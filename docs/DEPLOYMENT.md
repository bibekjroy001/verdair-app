# Deployment and site settings

The app runs on Vercel at **https://verdair.bibek.co.in**. The older `verdair.vercel.app` address redirects to it (`redirects` in `vercel.json`).

## Deploy

```bash
npm run verify   # types, lint, tests
vercel --prod    # runs `npm run build`, then publishes dist/
```

`npm run build` is three steps: `tsc -b`, `vite build`, then `scripts/bundle-plant.mjs`. The last step packs the plant page's ES modules (`public/plant/`) into one `dist/plant/app.js` and rewrites `dist/weather-plant-lab.html` to load it. In development the plant still loads as separate modules, so edit `public/plant/` as usual.

## Changing the site address

The address appears in these files. `server/siteAddress.test.ts` fails if any of them drifts from the `homepage` in `package.json`, so change `homepage` first and let the test list what is left.

| File                                      | What it holds                                                                      |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| `index.html`                              | canonical link, Open Graph and Twitter tags, JSON-LD                               |
| `public/sitemap.xml`, `public/robots.txt` | the sitemap URL                                                                    |
| `public/.well-known/security.txt`         | `Canonical:` line                                                                  |
| `vercel.json`                             | `Access-Control-Allow-Origin` (the new address) and the redirect (the old address) |
| `server/services/geo.ts`                  | User-Agent sent to OpenStreetMap                                                   |

## Security headers (`vercel.json`)

- **CSP** starts from `default-src 'none'` and lists each source type explicitly. No inline styles or inline scripts are allowed. React sets styles through the DOM (`element.style`), which the policy permits.
- **The one inline script** is the import map in `public/weather-plant-lab.html`, pinned by its SHA-256 hash in `script-src`. If you edit the import map (for example to upgrade Three.js), recompute the hash. `server/headers.test.ts` checks it and prints the expected value.
- **Three.js** loads from jsDelivr with a Subresource Integrity hash. When you change the version, update the URL and the `sha384` in both the import map and the `modulepreload` link.
- **COEP** is `require-corp`. Any new cross-origin resource must send CORS or `Cross-Origin-Resource-Policy` headers or the browser blocks it.
- Unknown paths return a real 404 (`public/404.html`). There is no catch-all rewrite, so a new client-side route needs its own rewrite in `vercel.json`.

## DNS

The domain's DNS is on Cloudflare. Keep the `verdair` record **DNS only** (grey cloud): the Cloudflare proxy injects an analytics script that the CSP blocks. This domain sends and receives no mail, so also publish:

```
verdair   MX    0 .
verdair   TXT   "v=spf1 -all"
_dmarc.verdair  TXT  "v=DMARC1; p=reject"
```

Turn on DNSSEC in Cloudflare and copy its DS record to the registrar.

## Cloudflare Turnstile

1. In the Cloudflare dashboard open **Turnstile** and add a widget in Managed mode whose only hostname is `verdair.bibek.co.in`.
2. In the Vercel project settings add `TURNSTILE_SECRET` (the secret key) and `VITE_TURNSTILE_SITEKEY` (the site key), for Production.
3. Redeploy. The site key is baked in at build time, so setting it without a redeploy does nothing.

The gate cannot be switched off on a deployment: without `TURNSTILE_SECRET` every API call is refused, and without `VITE_TURNSTILE_SITEKEY` visitors cannot pass the gate. Locally, with neither key, the gate is open for development. To test locally use Cloudflare's dummy keys: site key `1x00000000000000000000AA` and secret `1x0000000000000000000000000000000AA` always pass.

## Plant rendering cost

`public/plant/stage.js` detects software rendering (`SwiftShader`, `llvmpipe`) and then drops anti-aliasing, uses a 512 px shadow map and `animate.js` draws at 30 fps. Frames stop while the tab is hidden or the plant is off screen. To make the plant cheaper or sharper for everyone, change `MAX_PIXEL_RATIO` and `SHADOW_MAP_SIZE` at the top of `stage.js`.
