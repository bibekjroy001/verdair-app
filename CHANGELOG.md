# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Answers now show as text under the plant, and a box under the plant takes a typed question (it uses `/api/ask`). Before, an answer was only spoken and read out to screen readers.
- An expired human-check pass now asks for a page reload instead of reporting an air-data outage.
- High contrast and Simple answers toggles in the header (saved in the browser). Simple answers adds an easy-words style line to the AI prompt for spoken questions.
- A criteria table in the README.
- Cloudflare Turnstile on the voice, ask and report routes. It switches on when `TURNSTILE_SECRET` and `VITE_TURNSTILE_SITEKEY` are set, and runs alongside BotID. CSP allows `challenges.cloudflare.com`.
- Custom domain `verdair.bibek.co.in`; the old `verdair.vercel.app` address redirects to it. `docs/DEPLOYMENT.md` covers deploys, the address, headers and DNS, and `server/siteAddress.test.ts` keeps every file on the same address.
- A real `404.html`, `sitemap.xml`, a canonical link, Open Graph and Twitter tags, JSON-LD and a social preview image. The page keeps one `h1` while the readings load or fail.
- `scripts/bundle-plant.mjs` packs the plant page's modules into one minified file on build.
- Inspection fixes from two strict reviews. Their working ledger lives in git history; the fixes are listed in this changelog.
- `docs/TESTING.md`, a client/server contract test, axe accessibility tests, plant-data guard tests and shuffle-safe test isolation.
- Credit links to Open-Meteo and OpenStreetMap, a skip link, and 44 px touch targets.
- `LICENSE` (MIT), `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, issue and pull request templates, `CODEOWNERS` and a CI workflow in `.github/workflows/ci.yml`.
- A coverage gate (`npm run coverage`) and about 55 new tests, including direct tests for location lookup, the day view, voice playback and the plant's messaging.

### Changed
- Security headers: CSP starts from `default-src 'none'` and allows no inline styles; added `Cross-Origin-Embedder-Policy: require-corp`, HSTS `preload` and a CORS origin pinned to the site address. The catch-all rewrite is gone, so unknown paths return 404.
- Plant performance: Three.js loads as `three.module.min.js`; the frame loop pauses when the tab is hidden or the plant is off screen; software rendering gets a low-power mode; pixel ratio is capped at 1.5 with a 1024 px shadow map. Blocking time in a desktop Lighthouse run fell from about 11.9 s to about 0.2 s.
- The details panel loads after the headline, and BotID loads when the page is idle.
- Shared pure logic moved from `src/utils` to `shared/`; components renamed to match what they show (`PollutionNumbers`, `TodayCard`, `HourlyForecast`, `StatusHeader`). The server now writes the status label, forecast and detail cards (`display`) and the neighbourhood sentences.
- Severe smog now wins over rain in the plant scene, and the page, advice and AI text use one air-quality label.
- Place search uses Open-Meteo only. Nominatim is limited to a cached reverse lookup.
- The app is light-only by design (the dead dark-mode styles are gone).
- The filter-box time now grows with the AQI, and the mask card uses one consistent dose.
- The 3D plant loads after the page content has painted, and its shaders compile in parallel. Leaf and droplet transmission was replaced with cheaper transparency and a faint glow. Together these cut blocking time from about 1.6 s to about 80 ms.
- The hCaptcha gate is gone for good; Cloudflare Turnstile replaces it (see Added).

### Fixed
- Indoor-air tips no longer attach to commute questions such as "walk home from school" (the topic match now uses whole indoor phrases).
- The place name now goes through the prompt-injection scan before it reaches the AI.
- Requests with a bad place, an empty question or an unusable recording no longer count against the shared daily AI budget; the budget is checked once the input is valid.
- `plant.js` was split so `droplets.js` holds the water-bead code and no source file passes 200 lines.
- Fingerprinted build assets under `/assets/` are cached for a year (`immutable`), and CI now also checks formatting and prints the Node version.
- The AI health prompt no longer tells the model to add diseases that the risk list does not name.
- Request bodies are limited by bytes, not characters, and a character split across stream chunks is decoded correctly.
- The dialog's Tab trap covers inputs, links and text areas as well as buttons, and holds focus when nothing inside can take it.
- AI answers no longer split decimals ("PM2.5 is 216.5" was read as "216. 5").
- The local hour is read from the reading time, so half-hour zones such as India and Nepal are right, and hourly arrays that start on the previous day are aligned.
- Missing coordinates return 400 instead of reading as (0, 0); nearby reports cover the full 6 km; IPv6 limits use /64; the prompt-injection scan sees through hidden characters.
- Search no longer shows stale suggestions or picks the previous city on Enter.
- Removed the unused US EPA AQI code, together with its earlier fix.
- Profile detection no longer treats "person", "season", "recycling" or "kidney" as a child or an athlete.
- The favicon is a real file, which fixes the W3C validator error.

## [0.1.0] - 2026-11-28

First tagged version of the project: live air data for any city, a 3D plant that reacts to the weather, spoken questions with safety rules the AI cannot loosen, and anonymous neighbourhood smoke reports.
