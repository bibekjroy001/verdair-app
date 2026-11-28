# Verdair

[![CI](https://github.com/bibekjroy001/verdair-app/actions/workflows/ci.yml/badge.svg)](https://github.com/bibekjroy001/verdair-app/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Node 24](https://img.shields.io/badge/node-%E2%89%A524-339933)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)

A talking plant that shows how clean the air is in any city and answers spoken questions about air, health and greener daily routines.

Live: https://verdair.vercel.app

## Chosen vertical: Urban Air Quality Assistant (Challenge 06)

**Persona:** a city resident who wants to know, in plain words, whether the air is safe right now and what to do about it: when to open windows, how risky it is for their health, how to cut their own emissions.

**Approach and logic**
- Live readings (PM2.5, PM10, NO2, CO, weather, boundary-layer height) are fetched on the server from Open-Meteo, turned into an Indian CPCB AQI, and mapped to one of 8 plant scenes (smog, clear, fog, haze, dust, rain, frost, heat).
- Decisions use context: the place, local hour, season, temperature, the person's lifestyle and profile (child, elder, athlete, asthma), and unverified neighbourhood reports within 6 km.
- Fixed safety rules set a minimum verdict (go, caution, avoid). The AI words the advice and can only make it stricter, never looser.
- Vercel BotID and per-visitor rate limits protect the paid routes. The captcha is removed for now and is easy to put back (see `docs/captcha-removed/REINSTATE.md`).

**How it works:** open the app, see the plant for your place, tap it and ask a question out loud. The server transcribes, answers from live data and speaks back. Full detail is in the sections below.

**Assumptions**
- Open-Meteo is modelled data; it can understate very local fog or smoke.
- CPCB breakpoints are applied to the current reading, not a 24-hour average.
- Location comes from GPS if allowed, else the network, else New Delhi; the person's own choice always wins.
- Neighbourhood reports are anonymous and unverified, and are always labelled that way.
- Health and routine advice is general guidance, not medical advice.

## The plant reacts to the real weather

The plant has no picker, tour or keyboard shortcuts. It shows the scene the server derives from live data for the chosen place, and stays hidden until that data arrives. If live data is unavailable the app says so instead of showing a sample scene. The plant page cannot be browsed on its own: opening it directly sends you to the app. The camera is fixed, so scrolling and swiping on phones and desktops work normally over the plant.

Each picture is the live site on 28 November 2026 for a different place. The plant, its colour, the mist and the page background all follow the weather Open-Meteo reports at that moment.

| | |
|---|---|
| <img src="docs/screenshots/gallery/riyadh-dust.jpg" alt="Riyadh" /><br>**Riyadh**: dust storm, AQI 532, PM10 above 500. The plant is coated and dry, with dust streaks in the air. | <img src="docs/screenshots/gallery/delhi-smog.jpg" alt="New Delhi" /><br>**New Delhi**: smog, AQI 221. Drooping, sooty leaves on an amber page. |
| <img src="docs/screenshots/gallery/marble-bar-heat.jpg" alt="Marble Bar" /><br>**Marble Bar, Australia**: extreme heat, 43°C. Wilting, bleached leaves on a warm page. | <img src="docs/screenshots/gallery/jakarta-rain.jpg" alt="Jakarta" /><br>**Jakarta**: rain showers, 26°C. Wet, upright leaves with rain streaks. |
| <img src="docs/screenshots/gallery/anchorage-snow.jpg" alt="Anchorage" /><br>**Anchorage**: snow, 0°C (feels -4°C). Frosted leaves on an icy-blue page. | <img src="docs/screenshots/gallery/reykjavik-clear.jpg" alt="Reykjavik" /><br>**Reykjavik**: clean air, AQI 8. A healthy plant on a clear, white page. |
| <img src="docs/screenshots/gallery/honolulu-clear.jpg" alt="Honolulu" /><br>**Honolulu**: clean air, AQI 15. Full, glossy leaves. | <img src="docs/screenshots/gallery/fog-preview.jpg" alt="Heavy Fog scene" /><br>**Heavy Fog scene** (forced preview, because no city had fog at capture time): drifting cloud puffs appear only when visibility is under 1 km. |

Verdair was built for **PromptWars Challenge 06, Urban Air Quality Assistant**: a GenAI assistant that helps families and communities cope with severe winter smog, with low-emission routines, indoor air hacks and sustainable alternatives tailored to their location and lifestyle, and a clear explanation of the direct impact of their choices.

---

## Contents

1. [What it does](#what-it-does)
2. [How the AI is kept honest](#how-the-ai-is-kept-honest)
3. [Architecture](#architecture)
4. [Tech stack](#tech-stack)
5. [Project layout](#project-layout)
6. [End-to-end flows](#end-to-end-flows)
7. [API reference](#api-reference)
8. [Domain logic](#domain-logic)
9. [Security and privacy](#security-and-privacy)
10. [Configuration](#configuration)
11. [Run it locally](#run-it-locally)
12. [Test and quality checks](#test-and-quality-checks)
13. [Deploy](#deploy)
14. [Known limitations](#known-limitations)
15. [Contributing](#contributing)
16. [License](#license)

---

## What it does

- **Your location, automatically.** On arrival the app asks for GPS permission. If you allow it, GPS is used (rounded to about 1 km, named through OpenStreetMap). If you decline or GPS is unavailable, it falls back to your approximate location from your network address, then to New Delhi. The page shows which one it used, and your own search or compass tap always wins.
- **Any city in the world.** Search by name (Open-Meteo geocoding plus OpenStreetMap Nominatim, so states and regions such as "Punjab" resolve too), use GPS, or fall back to your IP location, then to New Delhi.
- **A plant that reacts to the air.** A procedural 3D plant (Three.js) switches between weather regimes such as Morning Smog, Smoky Haze, Clear Breeze, Fresh Rain and Freezing Frost. The whole page background takes on the regime's colour, so the area under the plant always matches the scene above it.
- **Plain-language status.** One word (Good ... Hazardous), one sentence from the plant, the AQI and temperature, then "What to do today" with the best and worst times outside.
- **Talk to the plant.** Tap it, allow the microphone, and ask a question. Recording, speech-to-text, the answer and text-to-speech all run on the server. The answer is spoken; nothing is typed.
- **Health risk questions.** "What disease spreads at this temperature here?" combines today's weather with a rule-based risk list and an AI answer. It describes risks from conditions, not outbreak reports, and never diagnoses.
- **Routines, swaps and impact.** Say your commute and cooking once ("I ride a petrol bike 12 km and cook on wood"); the plant remembers it in your browser and later answers use it, with CO2 estimates from a fixed table.
- **Indoor air hacks.** Home tips in the details panel, and spoken answers drawn from a fixed list of vetted hacks.
- **Winter smog awareness.** Season-aware advice and a forecast warning; warm-up advice never involves burning anything.
- **Neighbourhood reports.** Anonymous smoke and burning reports, by form or by voice, shared within 6 km for 24 hours and always labelled unverified.

## How the AI is kept honest

| Risk | Safeguard |
|---|---|
| The model invents numbers | It only sees facts the server fetched for the selected place (AQI, PM2.5, PM10, temperature, humidity, wind, hour, season, neighbour reports) and a fixed CO2-per-km table. |
| The model says "go outside" in bad air | Safety limits live in code (`src/utils/askRules.ts`). The AI may make a verdict stricter, never looser. The person profile (child, elderly, asthma, athlete) is inferred from the spoken question. |
| Unscientific home tips | Indoor questions are handed a list of five vetted hacks, and a post-filter drops sentences mentioning bowls of water, hot showers, steam, humidifiers, essential oils, salt lamps or houseplants. |
| Prompt injection | All user text passes `src/utils/security.ts` (pattern scan, ChatML and script blocking, HTML escaping, length caps). The place name is stripped to letters, digits and basic punctuation before it reaches the prompt. |
| Spoken answers too long | Prompt limits (about 45 words, two sentences) plus a server cap of three sentences. |
| Fake reports from questions | A voice report is filed only when the text is not a question and the model flags a report; reports are limited to 3 per hour per person. |
| No AI available | The app falls back to rule-based advice and says so in the footer. |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React UI] -- postMessage --> Plant[3D plant iframe<br/>Three.js]
    UI --> Rec[recordSpeech<br/>MediaRecorder]
  end
  UI -- GET /api/weather/live --> API
  Rec -- POST /api/voice --> API
  UI -- /api/community/* --> API
  UI -- /api/location/* --> API
  subgraph Vercel[Vercel serverless: api/ wraps server/app.ts]
    API[Router] --> Bot[BotID check]
    API --> Tele[Telemetry + plant regime]
    API --> Asst[Assistant]
    Asst --> Ask[Ask: safety floor + prompt]
    Asst --> Comm[Community]
    API --> Speech[Speech to text / text to speech]
  end
  Tele --> OM[(Open-Meteo<br/>air quality + weather)]
  API --> Geo[(Open-Meteo geocoding<br/>Nominatim, ipwho.is)]
  Ask --> LLM[(Claude / Gemini)]
  Speech --> Gem[(Gemini speech models)]
  Comm --> Redis[(Upstash Redis)]
```

- The front end is a single-page React app. The server is one shared router (`server/app.ts`) that runs locally under `node:http` and on Vercel as serverless functions, where each `api/*.ts` file is a two-line wrapper.
- There are no SDKs for Claude, Gemini or Upstash. Server code calls their REST APIs with `fetch`.
- Server state is minimal: an in-memory weather cache (15 minutes per place) and the Redis database for reports.

## Tech stack

**Languages and tooling**

| Layer | Technology |
|---|---|
| Language | TypeScript 7.0 (ES2023, ES modules), HTML and CSS |
| UI | React 19, Tailwind CSS 4 (Vite plugin), lucide-react icons |
| 3D plant | Three.js 0.165, loaded from the jsDelivr CDN with integrity hashes, by the modules in `public/plant/` (procedural geometry, no model files) |
| Build | Vite 8 with `@vitejs/plugin-react` |
| Tests | Vitest 5 (Node environment) |
| Lint | oxlint (react and typescript plugins), TypeScript `strict` |
| Validation | Zod (AI insight schema) |
| Runtime | Node 24 (the local API server runs `.ts` files directly) |

**Services**

| Purpose | Service |
|---|---|
| Air quality and weather | Open-Meteo air-quality and forecast APIs (free, no key) |
| Place search | Open-Meteo geocoding, OpenStreetMap Nominatim, ipwho.is (IP location) |
| AI answers and plant sentence | Anthropic Claude (`claude-haiku-4-5` by default) and Google Gemini (`gemini-2.5-flash` by default); order set by `LLM_PRIMARY` |
| Speech to text | Gemini (`gemini-flash-lite-latest`, then `gemini-3-flash-preview`) |
| Text to speech | Gemini TTS models with fallbacks, voice "Kore"; the browser's `speechSynthesis` is the last fallback |
| Shared reports | Upstash Redis through its REST API (sorted sets), or in-memory when not configured |
| Hosting and bot defence | Vercel (static site plus serverless functions) and Vercel BotID |

Runtime dependencies: `react`, `react-dom`, `@tailwindcss/vite`, `botid`, `lucide-react`, `zod`. Build and test tools (Vite, TypeScript, `tailwindcss`, Vitest, oxlint) are dev dependencies.

## Project layout

```
api/                  Vercel entry points (two lines each, call server/vercel.ts)
server/
  app.ts              Router: one table of routes, small read handlers
  askRoutes.ts        Typed and spoken questions, reports (bot-protected routes)
  http.ts             JSON helpers, body size cap, trusted client IP
  validate.ts         Coordinate, audio type and base64 checks
  botGuard.ts         Vercel BotID check (fails closed)
  limits.ts           Per-IP, daily and upstream rate limits (keyed IP hash, in-memory fallback)
  geo.ts              Place search and location resolve
  openMeteo.ts        Open-Meteo client: typed readings, no invented values
  telemetry.ts        Builds the payload: AQI, plant scene, heat and fog advice, AI wording
  advice.ts           Heat routine, indoor tips, impact ledger
  cache.ts            Small TTL cache
  insight.ts, llm.ts  Provider fallback for AI text (Claude, Gemini)
  ask.ts              Question handling, safety floor, prompt, answer post-processing
  assistant.ts        Adds season and neighbourhood context, files voice reports
  speech.ts           Gemini speech to text and text to speech
  community.ts        Report model, grid, radius, summary
  store.ts            Upstash REST client with in-memory fallback
  index.ts            Local server on port 3001
  *.test.ts           Route, validation, rate-limit, Open-Meteo and header tests
src/
  App.tsx             Page layout only
  hooks/              usePlace, useLiveAir, useNearby, usePlantFrame
  components/         LocationBar, PlantVoice, PlantStage, DetailsPanel, LoadStatus,
                      LivingStatusCapsule, BentoCards, AqiRadar, InversionTimeline,
                      NeighbourhoodCard, CitizenReportModal, ErrorBoundary
  utils/              Pure logic: cpcbAqi, plantRegime, weatherCode, mixingWindows, healthRisks, askRules,
                      season, lowEmission, security, airQualityAdvice, dayView, recordSpeech, ...
  tests/              Vitest suites
public/
  weather-plant-lab.html   The 3D plant page: no controls, shown only inside the app (markup plus one import map)
  plant/                   Its ES modules and CSS: stage, regimes/, blend, stems, fog, messages, ...
  favicon.svg, robots.txt, .well-known/security.txt
docs/
  screenshots/             README images
  captcha-removed/         The removed hCaptcha code and REINSTATE.md (how to put it back)
  SECURITY_PLAN.md         Security design notes
.github/                   CI workflow, Dependabot, CODEOWNERS, issue and pull request templates
AGENTS.md                  Engineering rules for contributors and coding agents
CONTRIBUTING.md, CODE_OF_CONDUCT.md, SECURITY.md, CHANGELOG.md, LICENSE
```

## End-to-end flows

**Page load**

1. `App` posts to `/api/location/resolve`. The server returns the caller's IP location, or New Delhi.
2. For the chosen place the app fetches `/api/weather/live` and `/api/community/nearby` in parallel.
3. The server fetches Open-Meteo (pollutants, temperature, humidity, wind, rain, weather code, visibility and hourly boundary-layer heights), computes the AQI, picks the plant scene, builds the recommendations and asks the AI for the plant's sentence and advice (rule-based text if no AI answers). It caches the result for 15 minutes.
4. The header and search bar paint at once. The 3D plant iframe starts loading one frame after the air data has arrived, so it cannot delay the text, and it fades in when it reports `PLANT_READY` (which it sends only after its first rendered frame; 8 second cap). The app tells the plant which regime to show with `postMessage({type: 'SET_REGIME', regimeIndex})`, and the plant answers with `{type: 'REGIME_BG', bg}` so the page background follows the scene colour. Messages are accepted only from the plant iframe.
5. If the API is unreachable, the app says so and offers "Try again". It never shows a made-up scene.

**Voice question**

1. Tap the plant. `recordSpeech` records with the microphone, detects speech by volume and stops 1.3 seconds after you finish (7 seconds if you never speak, 12 seconds at most).
2. The audio goes to `/api/voice` as base64 with your place and remembered lifestyle.
3. The server checks BotID and the rate limit, transcribes with Gemini, and sanitises the text.
4. `runAssistant` adds the season note and the neighbourhood summary. `answerQuestion` infers the person profile, builds the prompt, calls the AI under an 8 second budget, applies the safety floor and cleans the answer.
5. If the speech was a report ("someone is burning garbage nearby"), a report is filed and the answer becomes one thank-you sentence plus how many neighbours also reported.
6. The server synthesises the answer with Gemini TTS and returns a WAV. The browser plays it. If the audio is missing, the browser's own voice reads the text. The answer is also available to screen readers.
7. If you stated lifestyle facts, the server returns a short `remember` line and the browser stores it under `verdair_lifestyle` (with a visible Forget button).

**Neighbourhood report**

The form sends only the category and your coordinates. The server rounds coordinates to two decimals, stores a record in a grid cell, and allows 3 reports per hour per hashed IP. The "Where" and "Details" fields stay on your device.

## API reference

All responses are JSON. The API is same-origin only and sends no CORS headers. Only GET, HEAD and POST are accepted (plus `OPTIONS`, which answers with 204). Protected routes return `403` if BotID flags the client as a bot.

| Endpoint | Purpose | Notes |
|---|---|---|
| `GET /api/location/search?q=` | Up to 6 places | Presets, major places, OpenStreetMap, minor places; de-duplicated |
| `POST /api/location/resolve` | GPS point or IP location | Falls back to New Delhi |
| `GET /api/weather/live?lat&lon&name` | Live conditions, plant scene, recommendations | 120 per minute per IP; coordinates validated; 15 minute cache; AI text for at most 30 new places per minute per IP and 4,000 per day, then rule-based text. Returns 502 if Open-Meteo has no data, never made-up numbers |
| `POST /api/ask` | Typed question to the assistant | BotID; 60 per minute per IP and a shared 5,000 per day cap. Not used by the UI, which is voice only |
| `POST /api/voice` | Audio in, spoken answer out | BotID; same limits; `503` if no Gemini key |
| `GET /api/community/nearby?lat&lon` | Reports within 6 km, last 24 hours | |
| `POST /api/community/report` | File a report | BotID; 3 per hour per person |

Response bodies and status codes are in `server/app.ts`.

## Domain logic

- **AQI** (`src/utils/cpcbAqi.ts`): piecewise-linear sub-indices for PM2.5, PM10, NO2 (µg/m³) and CO (mg/m³) using the Indian CPCB breakpoints; the AQI is the highest sub-index. It uses current readings against CPCB's 24-hour breakpoints and four pollutants only, so it approximates, but is not, the official index. Plain labels: Good, Fine, Moderate, Unhealthy, Very unhealthy, Hazardous.
- **Plant scene** (`src/utils/plantRegime.ts`), first match wins, all from live Open-Meteo data: snow or 1 °C and below gives Freezing Frost; dust at 120 µg/m³ or more gives Dust Storm; a rain, drizzle or thunderstorm weather code (or any rainfall) gives Fresh Rain; AQI above 250 gives Morning Smog; a fog code or visibility under 1 km gives Heavy Fog; 35 °C or a feels-like of 38 °C or more gives Summer Heat; AQI above 150 or PM2.5 above 90 gives Smoky Haze; otherwise Clear Breeze. The plant's sentence never claims rain cleaned polluted air.
- **Hourly forecast** (`src/utils/mixingWindows.ts`): built from Open-Meteo's real hourly boundary-layer heights for the place's local day. Shallow morning hours are the worst (pollution is trapped near the ground), deep afternoon hours are the best. The same schedule produces the best and worst times shown in "What to do today".
- **Extreme heat** (`src/utils/heat.ts`): at 35 °C or a feels-like of 38 °C or more (and no serious pollution), the advice switches to heat safety (avoid the sun in the hottest hours, drink water, keep curtains drawn), the best and worst times come from Open-Meteo's hourly feels-like temperature, and the hourly chart shows hot hours instead of pollution mixing. The assistant is told never to suggest opening windows or exercising outdoors in the daytime then.
- **Fog outlook** (`src/utils/fog.ts`): from Open-Meteo's hourly visibility and weather codes for the next 24 hours, the app announces fog before it arrives, using the Indian Meteorological Department's classes (very dense under 50 m, dense under 200 m, moderate under 500 m, shallow under 1 km). The fog window becomes the worst time of the day, and the plant switches to the Heavy Fog scene (drifting cloud puffs appear around the plant only in this scene) while visibility is under 1 km. Open-Meteo is a weather model, so it can understate local fog compared with official observations.
- **Safety limits** (`src/utils/askRules.ts`): caution above AQI 100 and avoid above 200 for adults; caution above 50 and avoid above 150 for children, the elderly and people with asthma; caution above 100 and avoid above 150 for people exercising hard.
- **Health risks** (`src/utils/healthRisks.ts`): rules for mosquito-borne disease (22 to 34 °C with humidity at 60% or more, or rain), water-borne disease (rain and 20 °C or more), heat illness (32 °C or more), flu and colds (15 °C or less and dry), cold stress, breathing problems (AQI above 150) and fungal infections.
- **Season** (`src/utils/season.ts`): winter smog season is November to February north of 20°N, June to August south of 20°S, never in the tropics; October and November add crop-stubble burning for northern India.
- **Low emissions** (`src/utils/lowEmission.ts`): approximate g CO2e per passenger-km (petrol car 170, motorcycle 114, bus 105, metro or train 35, walking or cycling 0), based on rounded UK government conversion factors; weekly saving assumes ten trips.
- **Home tips**: the filter-box clearance time and the "cigarettes' worth" mask figure are simple heuristic formulas, not measurements.

## Security and privacy

- **Captcha (removed for now):** the hCaptcha gate is out of the app while it is tested. The original code is saved in `docs/captcha-removed/`, with steps to restore it in `REINSTATE.md`.
- **Bot defence:** Vercel BotID protects the voice, ask and report routes. A plain script request is refused; a real browser passes without a puzzle. This is automated detection, not a visible CAPTCHA.
- **Rate limits:** deliberately generous so reviewers and testers on a shared network are not blocked: 60 questions per minute per IP, 120 weather, search and neighbourhood requests per minute per IP, and a shared cap of 5,000 questions per day for the whole demo. Reports are limited to 3 per hour per person, and a map cell keeps at most 200 reports. Counters live in Redis (keyed-hash IPs, fixed windows). If Redis is unreachable, a per-instance counter keeps the limits in force instead of switching them off.
- **Real client IP only:** the limiter reads the platform-set `x-vercel-forwarded-for`, never a caller-supplied `X-Forwarded-For`, and rejects anything that is not an IP address.
- **Upstream protection:** coordinates are rounded to 2 decimals, results are cached, and one global hourly cap on uncached weather fetches protects the free Open-Meteo quota.
- **Request hygiene:** 600 KB body cap, audio limited to 400 KB of base64 and an audio MIME allow-list, coordinates range-checked, text inputs length-capped, GET and POST only, no CORS (same-origin app), `no-store` on API replies.
- **Security headers:** a strict content-security policy (no inline or eval scripts; the one inline import map is pinned by hash and the CDN modules by integrity hash), HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy` on every response. The page and the plant iframe check message origins.
- **Secrets:** API keys exist only as Vercel environment variables and in a git-ignored local `.env`. They are never in the repository, and the deployment is not linked to the public GitHub repository.
- **Privacy:** no accounts. Reports store only a category, a random id, a timestamp and coordinates rounded to about 1 km, and the IP is kept only as a salted, keyed hash for the rate limit. Lifestyle notes stay in the browser.
- **Input handling:** user text is length-limited, scanned and HTML-escaped; the UI renders text through React, which escapes output.

## Configuration

Copy `.env.example` to `.env`.

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Claude for answers and the plant's sentence |
| `GEMINI_API_KEY` | Gemini for voice, and as a second text provider |
| `IP_HASH_SALT` | Secret salt for the IP hash used by rate limits |
| `LLM_PRIMARY` | `claude` puts Claude first; unset puts Gemini first |
| `ANTHROPIC_MODEL`, `GEMINI_MODEL`, `GEMINI_STT_MODEL`, `GEMINI_TTS_MODEL`, `GEMINI_VOICE` | Optional overrides |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) | Shared reports. Without them, reports live in server memory and are not shared between serverless instances |

With no AI keys the app still runs on rule-based advice. Voice needs `GEMINI_API_KEY`.

## Run it locally

Requires Node 24 or newer.

```bash
npm install
cp .env.example .env     # add your keys
npm run api              # API on http://127.0.0.1:3001 (reads .env)
npm run dev              # app on http://localhost:5173, proxies /api to the API
```

BotID reports every request as human in local development.

## Test and quality checks

```bash
npm run verify    # tsc -b (strict), oxlint, then vitest
npm run lint      # oxlint on src, server, api and the plant modules
npm run coverage  # vitest with a coverage gate (fails if coverage drops)
npm run build     # type-check and production build
```

There are 491 automated tests in 61 files, with about 99% statement, 95% branch and 99% line coverage. `npm run coverage` fails if statements fall below 98%, branches below 94%, functions below 98% or lines below 99% (set in `vite.config.ts`).

- **Pure logic** (`src/utils`, `src/tests`): the AQI maths (CPCB and US EPA, including the gaps between breakpoints), advice bands, plant-scene rules, the hourly mixing schedule, heat and day-view rules, health rules, season logic and the input sanitiser.
- **React** (`src/tests`, jsdom and Testing Library): every component and hook, including keyboard focus in dialogs, live regions, the voice flow (recording, server audio, browser speech, errors) and the plant starting only after the page content is ready.
- **Server** (`server/*.test.ts`): the real request handler with fake requests and a stubbed `fetch`: routing, input validation, body and audio limits, rate limiting, the report flow, the Open-Meteo client, location resolving, AI answers and the content-security headers.
- **Plant messaging** (`src/tests/plantMessages.test.ts`): the plant page applies weather only from its parent window and announces it is ready only after its first frame. The WebGL drawing itself is checked by eye in a browser.

## Deploy

The site runs on Vercel and is deployed from the command line (`vercel deploy --prod`). Environment variables are set with `vercel env add`. For shared reports, add the Upstash Redis integration from the Vercel dashboard. The Vercel project is deliberately not connected to this public repository.

## Low-bandwidth behaviour

- The whole page is about 0.3 MB compressed (app 87 KB, plant 24 KB, Three.js 204 KB), and the weather data is about 1 KB.
- The page appears as soon as the data arrives. The 3D plant fades in when it has loaded, so a slow connection never shows a blank screen.
- Voice questions upload about 16 kbit/s of audio. On a slow connection or in data-saver mode (3G or slower, under 1.5 Mbit/s, or saveData), the server skips generated speech, returns only the text (under 1 KB), and the browser reads it aloud with its built-in voice. In a test this cut a voice answer from about 12 s and 490 to 690 KB of download to about 6 s and no audio download.
- On faster connections the generated voice is sent at 16 kHz to keep it small.
- Weather and search responses are cached at the edge for 60 seconds and one hour.

## Known limitations

- Air quality comes from Open-Meteo's modelled data, not ground sensors, so values can differ from local monitoring stations. If Open-Meteo returns partial data, defaults are used.
- Disease answers are risks inferred from weather, region and month. They are not outbreak data.
- Community reports are self-reported and unverified, and one network can be rate-limited together.
- The 3D plant receives only a scene index from the app. Frost takes priority over everything when it is 1 °C or colder.
- The plant needs WebGL and loads Three.js from a CDN.
- Voice needs a browser with microphone recording support and takes roughly ten seconds per answer.
- Hindi, Bengali, Assamese and Nepali answers are supported by prompt but have had limited testing.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, the checks to run before a pull request and the commit style. The engineering rules live in [AGENTS.md](AGENTS.md). Security problems go through [SECURITY.md](SECURITY.md), and everyone is expected to follow the [code of conduct](CODE_OF_CONDUCT.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
