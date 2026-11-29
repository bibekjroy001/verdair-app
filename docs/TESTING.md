# Testing guide

How the tests are organised, what each kind proves, and how to add one. Run everything with `npm run verify`.

## Commands

| Command | What it does |
|---|---|
| `npm run verify` | Strict type-check, lint (zero warnings), then every test. CI runs this first. |
| `npm run test:watch` | Re-runs the tests that touch the files you save. |
| `npm run coverage` | Runs the tests with a coverage gate (98% statements, 94% branches, 98% functions, 99% lines). The build fails if coverage drops. An HTML report is written to `coverage/`. |
| `npx vitest run path/to/file.test.ts` | Runs one file. |

## Where tests live

A test sits next to the file it checks, with the same name plus `.test.ts` or `.test.tsx`.

| Folder | Holds | Example |
|---|---|---|
| `shared/` | Pure rules used by the app and the server: AQI maths, plant scenes, advice, safety limits, forecast, input sanitiser | `shared/air/cpcbAqi.test.ts` |
| `server/` | The real request handler with fake requests and a stubbed `fetch`: routing, validation, limits, upstream clients, AI answers, headers | `server/app.routes.test.ts` |
| `src/components/` | One component each, in jsdom with Testing Library | `src/components/location/LocationBar.test.tsx` |
| `src/hooks/` | One hook each, including races and failure paths | `src/hooks/useLiveAir.test.tsx` |
| `src/utils/` | App-only helpers | `src/utils/recordSpeech.test.ts` |
| `src/` | Whole-app tests: `App.test.tsx` (flows), `App.a11y.test.tsx` (axe), `plantMessages.test.ts`, `plantRegimes.test.ts` | |
| `src/testing/` | Shared test setup and fixtures. Not shipped. | `src/testing/fixtures.ts` |

## What each layer proves

- **Rules (`shared/`)** are pure functions, so tests pass inputs and check outputs, including the boundaries (AQI 50 / 51, 100 / 101, and so on).
- **Server tests** call `handleRequest` directly. Open-Meteo, Claude and Gemini are replaced by `stubFetch` in `server/testHelpers.ts`, so no test touches the network or needs a key.
- **Contract test (`server/contract.test.ts`)** feeds the real `/api/weather/live` and `/api/community/nearby` responses through the same Zod schema the app uses. If one side changes the shape alone, this fails.
- **Component and hook tests** query by role and accessible name, the way a person (or screen reader) finds things. They do not read class names or internals.
- **Accessibility (`src/App.a11y.test.tsx`)** runs axe on the main screen, the open details panel and the report dialog. Colour contrast is excluded because jsdom does not render colours.
- **Plant data (`src/plantRegimes.test.ts`, `src/plantMessages.test.ts`)** guard the plain-JavaScript plant page: regime order matches the server's indexes, every regime defines the same settings, and the page only trusts messages from its parent window.

## Writing a test

1. Put it next to the code, named after it.
2. Build inputs with `livePayload()` from `src/testing/fixtures.ts`. It builds `display` with the real server code, so tests cannot drift from production.
3. Fix a bug by writing the failing test first.
4. Keep each test to one behaviour, and name it as a sentence ("shows an updating note instead of the time while loading").
5. No real network, no real timers longer than a few milliseconds, no shared state between tests (`src/testing/setup.ts` cleans up after each one).

## Not covered by automation

- The WebGL drawing of the plant. Open the app and cycle through the scenes (smog, fog, rain, frost, heat, dust, haze, clear).
- Speaking to the plant with a real microphone, and the Gemini speech models.
- Colour contrast and real screen-reader behaviour.

Check these by hand before a release.
