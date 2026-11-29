# Inspection findings

> **Historical record.** This ledger was written against an earlier version of the app (525 tests). Many items below are fixed since; the current state is in the [changelog](../CHANGELOG.md), and the current suite runs 1,100+ tests with `npm run verify`. Do not act on an item here without checking it against the code first.


Two strict reviewers audited the app on 29 November 2026: one ran it end to end (browser plus API), the other read the code and the test suite and ran mutation tests on a copy. This file lists every defect they confirmed, merged and ranked. "Fixed" boxes are ticked as each item is closed.

| Reviewer | Area | Score (their estimate) |
|---|---|---|
| End to end | Testing: testable, validatable, maintainable | 68 / 100 |
| Code and tests | Clean code | 84 / 100 |
| Code and tests | Testing and maintainability | 66 / 100 |

Measured: 525 tests, all green 3 of 3 times, but 1 test fails under `--sequence.shuffle`. Coverage 99.6% statements, 95.6% branches. Manual mutation test: 20 of 40 injected faults caught (50%).

## High

- [ ] **H1. AI answers corrupt decimals.** "PM2.5 is 216.5" is spoken as "PM2. 5 ... 216. 5". `server/assistant/ask.ts` `dropDubious` and `maxSentences` split on every dot. Fix: split on `(?<=[.!?])\s+`.
- [ ] **H2. Wrong local hour in half-hour zones.** `server/services/openMeteo.ts` rounds the UTC offset. New Delhi at 23:45 reports hour 0 ("Worst time: Now" is wrong); Adelaide and St John's are an hour off. Fix: read the hour from `current.time`.
- [ ] **H3. Hourly arrays break at local midnight.** Open-Meteo's `hourly.time[0]` can be yesterday, so the app showed "Dense fog right now" from yesterday's data (Kathmandu, 00:11). Fix: offset the index by the date difference.
- [ ] **H4. Search shows stale suggestions; Enter can pick the wrong city.** `useSuggestions` keeps results for the old query, and an error or abort leaves the old list. Fix: store results with their query and clear on failure.
- [ ] **H5. Nominatim policy.** The app calls Nominatim on every debounced keystroke, which its usage policy prohibits, with no result cache and no attribution.
- [ ] **H6. A test fails when run shuffled.** `src/plantMessages.test.ts` shares one `firstFrame` between tests. Fix: create it in `beforeEach`.
- [ ] **H7. Mutation score 50%.** Surviving faults include the safety floor (`>` vs `>=` in `askRules.ts`), night hours, frost/dust/fog/heat boundaries, AQI-50/100 edges, the IP-header priority and the NO2 breakpoint. Fix: exact-edge cases and exact-value assertions.
- [ ] **H8. 181 uncommitted changes.** A clone of the repository would not match what was graded.

## Medium

- [ ] **M1. Headline and advice contradict each other.** Lahore AQI 401: headline "Hazardous", advice "very unhealthy", summary "unhealthy all day"; the AI calls 374 "severe" while the label says "Very unhealthy". One label table must drive all wording.
- [ ] **M2. "Open windows" advice ignores fog, cold and the AQI.** Anchorage at -11 °C with dense fog says "Open your windows"; Riyadh (AQI 121) shows "Good time to open windows" at 13:00 under a "keep windows closed" headline.
- [ ] **M3. Best and worst windows are already in the past** (Riyadh at 21:15 shows 12 PM to 6 PM).
- [ ] **M4. Rain scene hides severe smog** (Jakarta AQI 332 shows "Fresh Rain").
- [ ] **M5. Filter-box clearance time is inverted** (worse air shows a shorter time).
- [ ] **M6. Mask card mixes units** (µg shown next to cigarettes with an undocumented 0.4 share).
- [ ] **M7. No attribution links** to Open-Meteo (required) or OpenStreetMap.
- [ ] **M8. Missing coordinates become (0, 0).** `/api/community/nearby` and `/api/location/resolve` with `null` or empty values answer 200 for Null Island.
- [ ] **M9. Dark mode does nothing.** The `dark` class is never added, so every `dark:` style is inert.
- [ ] **M10. Neighbour reports inside 6 km are missed.** The 3x3 grid of 0.05° cells covers less than the radius.
- [ ] **M11. October stubble-burning note never appears** because October is not counted as winter. The docs claim it does.
- [ ] **M12. `IP_HASH_SALT` defaults to empty.** The IP hash is then close to a plain hash. No startup warning.
- [ ] **M13. IPv6 limits are per full address** (a /64 owner can rotate), and `x-real-ip` is trusted when the Vercel header is missing.
- [ ] **M14. "AI can only make it stricter" is only true for typed answers and the action pill.** The headline, sentence and advice from the weather insight are unfiltered model text.
- [ ] **M15. Prompt-injection filter is easy to bypass** (zero-width characters, NUL-splitting, "forget everything above").
- [ ] **M16. Tests leak state.** `process.env` is set without restoring; cache, store and limiter state are never reset (tests dodge it with fresh IPs and unique coordinates).
- [ ] **M17. Real sleeps in tests** (`LocationBar`, `App`, `PlantStage`, `useLiveAir`), against the testing guide's own rule.
- [ ] **M18. Entry layer untested and excluded from coverage** (`server/vercel.ts`, `server/index.ts`, `api/*`), and 17 of 22 plant modules have no tests or type-checking.
- [ ] **M19. CSP hash is not tied to the page.** No test recomputes the import-map hash, so a whitespace edit would blank the plant in production.
- [ ] **M20. Seven functions over 25 lines** (`App` 65, `useLocationCombobox` 37, `LocationBar` 30, `useVoiceSession` 30, `CitizenReportModal` 27, `HourChart` 26, `runAssistant` 26).

## Low

- [ ] L1. Rate-limit (429), search failures and a dead API give generic or no messages; a cached page can look current after the API dies.
- [ ] L2. Report dialog does not close on a backdrop click.
- [ ] L3. Touch targets of 26 to 36 px (locate button, search box, close button, Cancel/Send) against a 44 px goal.
- [ ] L4. Hourly bar labels read "Keep windows closed" on green "Best hours" bars at high AQI.
- [ ] L5. API listens on all interfaces; any content type is parsed as JSON; a non-string `question` is coerced to "[object Object]".
- [ ] L6. Search ranking and duplicates (Arabic "Riyadh" returns Mauritania first; the server sends 6 results and the client shows 5).
- [ ] L7. No skip link; the only `h1` is the AQI label; error messages use `aria-live` instead of `role="alert"`.
- [ ] L8. Time ranges end at "12 AM"; a missing city from ipwho.is becomes "undefined".
- [ ] L9. Weak assertions (`toBeTruthy`, `resolves.toBeDefined`, `not.toThrow`); `hardening.test.ts` goes red on 2027-11-28 when `security.txt` expires.
- [ ] L10. Dead code: `calculateUsEpaAqi`, `US_EPA_PM25_BREAKPOINTS`, an unreachable guard in `cpcbAqi.ts`.
- [ ] L11. 16 unchecked `as` casts in production, duplicated helpers (`hourLabel` twice, 2-decimal rounding twice, `SOLAR_WINDOW_MAX_AQI` repeats `AQI.TRAPPED_SMOG`), `Date.now()` called directly in 8 server files.
- [ ] L12. Strictness gaps: no `noUncheckedIndexedAccess`, plant JS outside TypeScript, only oxlint's "correctness" rules on, no pre-commit hook, CI runs the tests twice.
- [ ] L13. 17 files start with a BOM and 50 working-tree files have CRLF although `.editorconfig` asks for LF.
- [ ] L14. Stale or wrong documentation (see below).
- [ ] L15. Slow suite (55 to 74 s); `isolate` tuning would save about 29 s.
- [ ] L16. Rate limiting and the in-memory report map are never pruned in fallback mode (the CSP and 404 parts are fixed; see the changelog).

### Stale or wrong documentation

README says `.env.example` lists every variable (the Upstash names are missing) and omits two docs; ARCHITECTURE claims October stubble burning and omits the trapped-smog clauses of the scene rules and the `x-real-ip` fallback; SECURITY_PLAN claims a secret salt and pruned maps; CHANGELOG lists the unused US-AQI fix and omits the large move into `shared/`; TESTING claims no shared state and only millisecond timers; AGENTS.md is titled "AAA" but sets the AA contrast ratio and uses a Windows-only command.

## Verified working

Prompt-injection refusal in English, Chinese and Spanish; safety floor holds; 120 per minute rate limit then 429 with `Retry-After`; 413 and 400 for oversize and invalid bodies; report limit (3 per hour) and validation; no secrets in files or history; CPCB breakpoints and hand-recomputed AQI for Riyadh, Kathmandu and Lahore match Open-Meteo; combobox, dialog focus trap and Escape; hourly slider keyboard use; error and recovery states; no horizontal scroll at 375 and 802 px; heading order, landmarks and `lang`; no import cycles; `npm audit` clean; 0 `any`.

## Not tested

Real microphone and Gemini speech, Safari and iOS recording, real screen readers, summer heat mode with live data, `vercel.json` headers on the deployed site, offline and slow-network behaviour, reduced-motion emulation.
