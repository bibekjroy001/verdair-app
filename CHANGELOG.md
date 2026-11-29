# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Inspection fixes: the full ledger of what two strict reviewers found is in `docs/INSPECTION_FINDINGS.md`.
- `docs/TESTING.md`, a client/server contract test, axe accessibility tests, plant-data guard tests and shuffle-safe test isolation.
- Credit links to Open-Meteo and OpenStreetMap, a skip link, and 44 px touch targets.
- `LICENSE` (MIT), `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, issue and pull request templates, `CODEOWNERS` and a CI workflow in `.github/workflows/ci.yml`.
- A coverage gate (`npm run coverage`) and about 55 new tests, including direct tests for location lookup, the day view, voice playback and the plant's messaging.

### Changed
- Shared pure logic moved from `src/utils` to `shared/`; components renamed to match what they show (`PollutionNumbers`, `TodayCard`, `HourlyForecast`, `StatusHeader`). The server now writes the status label, forecast and detail cards (`display`) and the neighbourhood sentences.
- Severe smog now wins over rain in the plant scene, and the page, advice and AI text use one air-quality label.
- Place search uses Open-Meteo only. Nominatim is limited to a cached reverse lookup.
- The app is light-only by design (the dead dark-mode styles are gone).
- The filter-box time now grows with the AQI, and the mask card uses one consistent dose.
- The 3D plant loads after the page content has painted, and its shaders compile in parallel. Leaf and droplet transmission was replaced with cheaper transparency and a faint glow. Together these cut blocking time from about 1.6 s to about 80 ms.
- The hCaptcha gate was removed while the app is tested. The original code is in the git tag `captcha-archive`, with steps to restore it in `docs/RESTORE_CAPTCHA.md`.

### Fixed
- AI answers no longer split decimals ("PM2.5 is 216.5" was read as "216. 5").
- The local hour is read from the reading time, so half-hour zones such as India and Nepal are right, and hourly arrays that start on the previous day are aligned.
- Missing coordinates return 400 instead of reading as (0, 0); nearby reports cover the full 6 km; IPv6 limits use /64; the prompt-injection scan sees through hidden characters.
- Search no longer shows stale suggestions or picks the previous city on Enter.
- Removed the unused US EPA AQI code, together with its earlier fix.
- Profile detection no longer treats "person", "season", "recycling" or "kidney" as a child or an athlete.
- The favicon is a real file, which fixes the W3C validator error.

## [0.1.0] - 2026-11-28

First tagged version of the project: live air data for any city, a 3D plant that reacts to the weather, spoken questions with safety rules the AI cannot loosen, and anonymous neighbourhood smoke reports.
