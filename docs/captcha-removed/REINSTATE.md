# Putting the captcha back

The hCaptcha gate was removed while the app is tested. Nothing else depends on it, and the original code is saved here as `.bak` files (these were never committed to git, so this folder is the only copy).

## 1. Restore the files

Copy each file back to the same path and drop the `.bak` suffix:

| Saved file | Restore to |
|---|---|
| `src/components/CaptchaGate.tsx.bak` | `src/components/CaptchaGate.tsx` |
| `src/components/HCaptchaWidget.tsx.bak` | `src/components/HCaptchaWidget.tsx` |
| `src/utils/captchaSession.ts.bak` | `src/utils/captchaSession.ts` |
| `src/tests/CaptchaGate.test.tsx.bak` | `src/tests/CaptchaGate.test.tsx` |
| `src/tests/HCaptchaWidget.test.tsx.bak` | `src/tests/HCaptchaWidget.test.tsx` |
| `server/captcha.ts.bak` | `server/captcha.ts` |
| `server/captcha.test.ts.bak` | `server/captcha.test.ts` |
| `api/captcha/verify.ts.bak` | `api/captcha/verify.ts` |

`CaptchaGate.tsx.bak` also has a temporary `VITE_CAPTCHA_DISABLED` shortcut at the top of `CaptchaGate`. Delete that line (and the `GatedApp` split) if you want the strict version. `captcha.ts.bak` has a matching `captchaDisabled()` helper.

## 2. Re-wire the app (where each piece plugs in)

**`src/main.tsx`** wrap the app:
```tsx
import { CaptchaGate } from './components/CaptchaGate'
// ...
<ErrorBoundary>
  <CaptchaGate>
    <App />
  </CaptchaGate>
</ErrorBoundary>
```

**Client API calls** now use plain `fetch`. Switch them back to `apiFetch` (from `../utils/captchaSession`) so a "solve again" answer from the server is retried:
- `src/components/CitizenReportModal.tsx` (report POST)
- `src/components/LocationBar.tsx` (city search)
- `src/components/PlantVoice.tsx` (voice POST)
- `src/hooks/useLiveAir.ts`
- `src/hooks/useNearby.ts`
- `src/utils/locate.ts`

**`server/app.ts`**
```ts
import { captchaConfigured, sessionCookie, sessionState, verifyCaptcha } from './captcha.ts';

async function handleCaptcha({ req, res, ip }: RouteContext) {
  if (!captchaConfigured()) return sendJson(res, 503, { error: 'The security check is not set up.' });
  if (await tooManyRequests('captcha', ip)) return tooMany(res, 'attempts');
  const body = await readBody(req, res);
  if (!body) return;
  if (!(await verifyCaptcha(body.token, ip))) return sendJson(res, 403, { error: 'The security check did not pass. Please try again.' });
  res.setHeader('Set-Cookie', sessionCookie());
  return sendJson(res, 200, { ok: true });
}

interface Route { post: boolean; run: Handler; public?: boolean; sensitive?: boolean }

// in ROUTES:
'/api/captcha/verify': { post: true, run: handleCaptcha, public: true },
'/api/community/report': { post: true, run: handleReport, sensitive: true },

/** Everything except the captcha itself needs a solved captcha. Fails closed when it is not configured. */
function passesCaptcha(req: IncomingMessage, res: ServerResponse, sensitive: boolean): boolean {
  if (!captchaConfigured()) {
    sendJson(res, 503, { error: 'The security check is not set up.' });
    return false;
  }
  const state = sessionState(req, sensitive);
  if (state === 'ok') return true;
  sendJson(res, 401, { error: 'Please complete the security check.', captcha: true, reason: state });
  return false;
}

// in handleRequest, right after the 404 check:
if (!route.public && !passesCaptcha(req, res, route.sensitive === true)) return;
```

**`server/limits.ts`** add to `PER_IP`:
```ts
captcha: { max: 30, windowSec: 60 },
```

**`server/testHelpers.ts`**
- add `import { sessionCookie } from './captcha.ts';`
- add `process.env.HCAPTCHA_SECRET ||= 'test-secret'; process.env.HCAPTCHA_SITEKEY ||= 'test-sitekey';`
- add `solvedAgo?: number | null` to `Call`, default `solvedAgo = 0` in `fakeRequest`, and
  `if (solvedAgo !== null) req.headers.cookie = sessionCookie(Date.now() - solvedAgo * 1000).split(';')[0];`

Without this step every existing API test would get a 401.

## 3. Config

- **`.env`** still has `HCAPTCHA_SECRET`, `HCAPTCHA_SITEKEY` and `VITE_HCAPTCHA_SITEKEY`. Add the same three to `.env.example` (empty) and to the Vercel project settings. `VITE_` is baked in at build time, so redeploy after setting it.
- **`vercel.json`** Content-Security-Policy: add ` https://hcaptcha.com https://*.hcaptcha.com` to `script-src`, `style-src`, `connect-src` and `frame-src`. The widget will not load without it.
- **`README.md`**: restore the "Captcha first" bullet under Security and privacy, and the `HCAPTCHA_*` row in the environment table.

## 4. Check

Run `npm.cmd run verify`. The restored `captcha.test.ts` and `CaptchaGate.test.tsx` cover the gate, the signed cookie, the 10-minute step-up for reports and the fail-closed behaviour.
