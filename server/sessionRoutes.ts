import { hasHumanPass, passCookie } from './platform/humanPass.ts';
import { readBody, sendJson, type RouteContext } from './platform/http.ts';
import { tooManyRequests } from './platform/limits.ts';
import { tokenIsHuman } from './platform/turnstile.ts';

const CHECK_FAILED = 'The human check did not pass. Please try again.';

/** Lets the page skip the challenge while an earlier pass is still valid. It reveals nothing else. */
export async function handleSessionStatus({ req, res }: RouteContext) {
  return sendJson(res, 200, { human: hasHumanPass(req) });
}

/** Swaps a solved Turnstile token for a signed pass cookie. This is the only route open without a pass. */
export async function handleSessionVerify({ req, res, ip }: RouteContext) {
  if (await tooManyRequests('session', ip))
    return sendJson(res, 429, { error: 'Too many attempts. Please wait a minute.' });
  const body = await readBody(req, res);
  if (!body) return;
  if (!(await tokenIsHuman(body.token, ip))) return sendJson(res, 403, { error: CHECK_FAILED });
  res.setHeader('Set-Cookie', passCookie());
  return sendJson(res, 200, { human: true });
}
