# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- `LICENSE` (MIT), `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, issue and pull request templates, `CODEOWNERS` and a CI workflow in `.github/workflows/ci.yml`.
- A coverage gate (`npm run coverage`) and about 55 new tests, including direct tests for location lookup, the day view, voice playback and the plant's messaging.

### Changed
- The 3D plant loads after the page content has painted, and its shaders compile in parallel. Leaf and droplet transmission was replaced with cheaper transparency and a faint glow. Together these cut blocking time from about 1.6 s to about 80 ms.
- The hCaptcha gate was removed while the app is tested. The original code is kept in `docs/captcha-removed/`, with steps to restore it.

### Fixed
- The US EPA AQI no longer reports 0 for PM2.5 readings that fall between its breakpoints (for example 12.05 µg/m³).
- Profile detection no longer treats "person", "season", "recycling" or "kidney" as a child or an athlete.
- The favicon is a real file, which fixes the W3C validator error.

## [0.1.0] - 2026-11-28

First tagged version of the project: live air data for any city, a 3D plant that reacts to the weather, spoken questions with safety rules the AI cannot loosen, and anonymous neighbourhood smoke reports.
