# Verdair security plan

Scope: the Vercel API (`/api/*`), the Upstash store, and the third-party services behind them. Status is updated as fixes ship.

## Flaws found in the backend audit

| # | Flaw | Risk | Fix |
|---|------|------|-----|
| 1 | `Access-Control-Allow-Origin: *` on every API reply | Any website can call the API from a visitor's browser and spend our quota | Remove CORS; the app is same-origin |
| 2 | Client IP taken from the first `X-Forwarded-For` value | A caller can fake the header to dodge every rate limit | Use `x-vercel-forwarded-for`, which the platform sets, else the socket address. `x-real-ip` is no longer trusted |
| 3 | The raw IP is pasted into `https://ipwho.is/${ip}` | Fake header gives path injection into an outbound request | Only call it with a value that passes `net.isIP` |
| 4 | No request-body size limit outside Vercel's 4.5 MB | Memory exhaustion on a self-hosted run; large audio burns Gemini tokens | 600 KB body cap, 400 KB audio cap, audio MIME allow-list |
| 5 | Rate-limit store down means no limit at all (fails open) | Store outage becomes a cost attack window | Fall back to an in-memory limiter |
| 6 | IP hash is plain SHA-256 cut to 16 chars, in two places | IPv4 space is small enough to reverse the hash | Keyed HMAC with `IP_HASH_SALT`, one shared function. The salt is empty by default for local runs; production logs a warning once if it is unset, so set it on Vercel |
| 7 | `/api/community/nearby` has no rate limit | Free Redis reads (9 cells per call) | Limit it like search |
| 8 | Latitude and longitude only checked for "finite" on ask, report, resolve | Junk Redis keys, junk upstream calls | Range check (-90..90, -180..180) everywhere |
| 9 | Reports: only 3 per IP per hour, cells unbounded | Rotating IPs can fill a cell and poison the neighbourhood summary | Keep at most 200 newest reports per cell |
| 10 | Search `q` and weather `name` have no length cap | Large upstream URLs, large cached responses | Cap at 80 characters |
| 11 | Every uncached weather miss calls Open-Meteo; coordinates not rounded in the upstream URL | Sweeping coordinates drains the free Open-Meteo quota | Round to 2 decimals and add a global hourly cap on uncached fetches |
| 12 | In-memory fallback maps never shrink | Slow memory leak | Prune expired counters, expired report cells and cap map sizes (done in `server/services/store.ts`) |
| 13 | No security headers (CSP, HSTS, nosniff, frame, referrer, permissions) | Clickjacking, MIME sniffing, no HTTPS pinning | Headers in `vercel.json` |
| 14 | API replies carry no `X-Content-Type-Options` or `no-store` | Sniffing, accidental caching of POST replies | Set on every API reply |
| 15 | GET-only routes also answer POST and the reverse | Larger surface than needed | Enforce the method per route |
| 16 | IPv6 limits keyed on the full address | One /64 owner can rotate addresses past every limit | Bucket IPv6 by /64; map IPv4-mapped addresses to IPv4 |
| 17 | Missing coordinates read as 0 | Requests for (0, 0) and junk upstream calls | Reject missing, blank and out-of-range coordinates with 400 |
| 18 | Any content type parsed as JSON | Cross-site "simple" POSTs reach the AI routes | Require `application/json` (415) |
| 19 | Prompt-injection scan ran on raw text | Zero-width and NUL characters hid phrases | Normalise first, then scan |
| 20 | Place search sent every keystroke to Nominatim | Breaks the OSM usage policy | Open-Meteo only for search; cached Nominatim reverse lookup |
| 21 | Local API listened on all interfaces | Reachable from the network | Bind to 127.0.0.1 |
| 22 | Weather, search and location routes had no human check | Scripts could pull live data and spend the upstream budget | Turnstile gate before the app; every route needs a signed 12-hour pass cookie (`server/platform/humanPass.ts`) |
| 23 | The API answered on any host, including preview copies | Clones of the site could use our keys and quota | On Vercel only `verdair.bibek.co.in` is answered (`server/platform/site.ts`), and Turnstile tokens must name that hostname |
| 24 | API replies were cached publicly on the CDN | A cached reply could reach a visitor without a pass | Browser-only `private` caching |

## Already sound (kept)

- BotID on `/api/ask`, `/api/voice`, `/api/community/report`, fails closed.
- Per-IP and daily caps on AI calls; AI can only make a verdict stricter than the rule floor.
- Prompt input passes the sanitizer and injection scan; profile and language are allow-lists.
- Reports store only category, rounded location, time. No IP, no text.
- API keys only in server env, sent in headers, never in URLs. `npm audit`: 0 vulnerabilities.
- Errors to clients are generic; details go to server logs only.

## Known limits (accepted)

- Many different IPs can still use up the daily AI cap. The cap exists to protect the bill; the app falls back to rule-based advice.
- Fixed-window limits allow a short double burst at a window edge.
- Reports are unverified by design and labelled that way.

## Verification

- Unit tests for IP parsing, range checks, body cap, limiter fallback.
- Live checks on the deployed site: oversized body, fake `X-Forwarded-For`, out-of-range coordinates, wrong method, CORS preflight, response headers.
