# Architecture and reference

How Verdair works in detail. The short overview is in the [README](../README.md).

## How the AI is kept honest

| Risk | Safeguard |
|---|---|
| The model invents numbers | It only sees facts the server fetched for the selected place (AQI, PM2.5, PM10, temperature, humidity, wind, hour, season, neighbour reports) and a fixed CO2-per-km table. |
| The model says "go outside" in bad air | Safety limits live in code (`shared/advice/askRules.ts`). The AI may make a verdict stricter, never looser. The person profile (child, elderly, asthma, athlete) is inferred from the spoken question. |
| Unscientific home tips | Indoor questions are handed a list of five vetted hacks, and a post-filter drops sentences mentioning bowls of water, hot showers, steam, humidifiers, essential oils, salt lamps or houseplants. |
| Prompt injection | All user text passes `shared/input/security.ts`: it is normalised first (control and zero-width characters removed, Unicode NFKC), then scanned for override phrases, role headers, ChatML and script tags, then HTML-escaped and length-capped. This is a speed bump, not the only defence: the user text is always last in the prompt and the AI can only tighten a verdict. The place name is stripped to letters, digits and basic punctuation before it reaches the prompt. |
| The weather text contradicts the numbers | The model is told the exact plain label for the AQI ("Very unhealthy"). `mergeInsight` then replaces any AI field that names a different air band, or that invites people outside or to open windows when the AQI is above 100, it is 5 °C or colder, fog is active or heat is extreme, with the rule-based wording (OWASP LLM05, improper output handling). |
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
  API --> Geo[(Open-Meteo geocoding<br/>Nominatim reverse lookup, ipwho.is)]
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
| Place search | Open-Meteo geocoding (search as you type). OpenStreetMap Nominatim only turns a GPS point into a name, cached for 24 hours. ipwho.is for the IP location. |
| AI answers and plant sentence | Anthropic Claude (`claude-haiku-4-5` by default) and Google Gemini (`gemini-2.5-flash` by default); order set by `LLM_PRIMARY` |
| Speech to text | Gemini (`gemini-flash-lite-latest`, then `gemini-3-flash-preview`) |
| Text to speech | Gemini TTS models with fallbacks, voice "Kore"; the browser's `speechSynthesis` is the last fallback |
| Shared reports | Upstash Redis through its REST API (sorted sets), or in-memory when not configured |
| Hosting and bot defence | Vercel (static site plus serverless functions) and Vercel BotID |

Runtime dependencies: `react`, `react-dom`, `@tailwindcss/vite`, `botid`, `lucide-react`, `zod`. Build and test tools (Vite, TypeScript, `tailwindcss`, Vitest, oxlint) are dev dependencies.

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
| `POST /api/location/resolve` | GPS point or IP location | A GPS fix that is blank or out of range returns 400. Otherwise falls back to the IP location, then New Delhi |
| `GET /api/weather/live?lat&lon&name` | Live conditions, plant scene, recommendations | 120 per minute per IP; coordinates validated; 15 minute cache; AI text for at most 30 new places per minute per IP and 4,000 per day, then rule-based text. Returns 502 if Open-Meteo has no data, never made-up numbers |
| `POST /api/ask` | Typed question to the assistant | BotID; 60 per minute per IP and a shared 5,000 per day cap. Not used by the UI, which is voice only |
| `POST /api/voice` | Audio in, spoken answer out | BotID; same limits; `503` if no Gemini key |
| `GET /api/community/nearby?lat&lon` | Reports within 6 km, last 24 hours, with the sentences and report types the card and form render | 400 when coordinates are missing |
| `POST /api/community/report` | File a report | BotID; 3 per hour per person |

Response bodies and status codes are in `server/app.ts`.

## Domain logic

- **AQI** (`shared/air/cpcbAqi.ts`): piecewise-linear sub-indices for PM2.5, PM10, NO2 (µg/m³) and CO (mg/m³) using the Indian CPCB breakpoints; the AQI is the highest sub-index. It uses current readings against CPCB's 24-hour breakpoints and four pollutants only, so it approximates, but is not, the official index. Plain labels: Good, Fine, Moderate, Unhealthy, Very unhealthy, Hazardous.
- **Plant scene** (`shared/plant/plantRegime.ts`), first match wins, all from live Open-Meteo data: snow or 1 °C and below gives Freezing Frost; dust at 120 µg/m³ or more gives Dust Storm; AQI above 250 (or above 180 while the morning layer traps smog) gives Morning Smog, even in rain; a rain, drizzle or thunderstorm weather code (or any rainfall) gives Fresh Rain; a fog code or visibility under 1 km gives Heavy Fog; 35 °C or a feels-like of 38 °C or more gives Summer Heat; AQI above 150 or PM2.5 above 90 gives Smoky Haze; otherwise Clear Breeze. The plant's sentence never claims rain cleaned polluted air.
- **Hourly forecast** (`shared/day/mixingWindows.ts`): built from Open-Meteo's real hourly boundary-layer heights for the place's local day. Shallow morning hours are the worst (pollution is trapped near the ground), deep afternoon hours are the best. The same schedule produces the best and worst times shown in "What to do today". A window that has already ended today is shown as "Tomorrow ...", and times that end at 0:00 read "midnight". Above AQI 100 no bar label suggests opening windows, and above AQI 200 the green bars read "Least bad hours". The page headline, routine headline, forecast summary and AI text all use the same plain label.
- **Extreme heat** (`shared/day/heat.ts`): at 35 °C or a feels-like of 38 °C or more (and no serious pollution), the advice switches to heat safety (avoid the sun in the hottest hours, drink water, keep curtains drawn), the best and worst times come from Open-Meteo's hourly feels-like temperature, and the hourly chart shows hot hours instead of pollution mixing. The assistant is told never to suggest opening windows or exercising outdoors in the daytime then.
- **Fog outlook** (`shared/day/fog.ts`): from Open-Meteo's hourly visibility and weather codes for the next 24 hours, the app announces fog before it arrives, using the Indian Meteorological Department's classes (very dense under 50 m, dense under 200 m, moderate under 500 m, shallow under 1 km). The fog window becomes the worst time of the day, and the plant switches to the Heavy Fog scene (drifting cloud puffs appear around the plant only in this scene) while visibility is under 1 km. Open-Meteo is a weather model, so it can understate local fog compared with official observations.
- **Safety limits** (`shared/advice/askRules.ts`): caution above AQI 100 and avoid above 200 for adults; caution above 50 and avoid above 150 for children, the elderly and people with asthma; caution above 100 and avoid above 150 for people exercising hard.
- **Health risks** (`shared/air/healthRisks.ts`): rules for mosquito-borne disease (22 to 34 °C with humidity at 60% or more, or rain), water-borne disease (rain and 20 °C or more), heat illness (32 °C or more), flu and colds (15 °C or less and dry), cold stress, breathing problems (AQI above 150) and fungal infections.
- **Season** (`shared/air/season.ts`): winter smog season is November to February north of 20°N, June to August south of 20°S, never in the tropics; October and November add crop-stubble burning for northern India, and the stubble note also appears in October, before winter smog season starts.
- **Low emissions** (`shared/advice/lowEmission.ts`): approximate g CO2e per passenger-km (petrol car 170, motorcycle 114, bus 105, metro or train 35, walking or cycling 0), based on rounded UK government conversion factors; weekly saving assumes ten trips.
- **Home tips** (`server/weather/advice.ts`): rough estimates, not measurements. The filter-box clearance time grows with the AQI (26 minutes at AQI 150, capped at 2 hours). The mask card assumes an adult breathes 12 m³ a day and spends 40% of it outdoors, an N95 stops 95% of fine dust, and one cigarette equals 22 µg/m³ of PM2.5 over 24 hours (Berkeley Earth rule of thumb), so the dust figure and the cigarette figure come from the same dose.

## Security and privacy

- **Cloudflare Turnstile gate:** `src/components/gate/HumanGate.tsx` shows the challenge before the app mounts. The token goes to `/api/session/verify`, which checks it with Cloudflare (`server/platform/turnstile.ts`; on a deployment the action must be `gate` and the hostname `verdair.bibek.co.in`) and sets a signed 12-hour pass cookie (`server/platform/humanPass.ts`). `server/app.ts` refuses every other route without a valid pass before its handler runs, and refuses any host other than `verdair.bibek.co.in` on a deployment (`server/platform/site.ts`). A deployment without `TURNSTILE_SECRET` refuses all API calls; local development without keys is open. API responses are cached privately in the browser only, so a shared CDN cache can never answer a visitor who has no pass.
- **Bot defence:** Vercel BotID protects the voice, ask and report routes. A plain script request is refused; a real browser passes without a puzzle. This is automated detection, not a visible CAPTCHA.
- **Rate limits:** deliberately generous so reviewers and testers on a shared network are not blocked: 60 questions per minute per IP, 120 weather, search and neighbourhood requests per minute per IP, and a shared cap of 5,000 questions per day for the whole demo. Reports are limited to 3 per hour per person, and a map cell keeps at most 200 reports. Counters live in Redis (keyed-hash IPs, fixed windows). If Redis is unreachable, a per-instance counter keeps the limits in force instead of switching them off.
- **Real client IP only:** the limiter reads the platform-set `x-vercel-forwarded-for` (else the socket address), never a caller-supplied `X-Forwarded-For` or `X-Real-IP`, and rejects anything that is not an IP address. IPv6 callers are limited per /64 network, and IPv4-mapped addresses share the IPv4 limit.
- **Request shape:** POST bodies must be `application/json` (otherwise 415), coordinates must be present and in range (otherwise 400, never (0, 0)), and a non-text `question` is rejected before any AI call. The local API listens on 127.0.0.1 only.
- **Third-party services:** the place search uses Open-Meteo only. Nominatim receives one cached reverse lookup per GPS fix with an identifying User-Agent, as its usage policy asks. The details footer links to Open-Meteo.com and OpenStreetMap as the licences require.
- **Upstream protection:** coordinates are rounded to 2 decimals, results are cached, and one global hourly cap on uncached weather fetches protects the free Open-Meteo quota.
- **Request hygiene:** 600 KB body cap, audio limited to 400 KB of base64 and an audio MIME allow-list, coordinates range-checked, text inputs length-capped, GET and POST only, no CORS (same-origin app), `no-store` on API replies.
- **Security headers:** a strict content-security policy (no inline or eval scripts; the one inline import map is pinned by hash and the CDN modules by integrity hash), HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy` on every response. The page and the plant iframe check message origins.
- **Secrets:** API keys exist only as Vercel environment variables and in a git-ignored local `.env`. They are never in the repository, and the deployment is not linked to the public GitHub repository.
- **Privacy:** no accounts. Reports store only a category, a random id, a timestamp and coordinates rounded to about 1 km, and the IP is kept only as a salted, keyed hash for the rate limit. Lifestyle notes stay in the browser.
- **Input handling:** user text is length-limited, scanned and HTML-escaped; the UI renders text through React, which escapes output.

## Low-bandwidth behaviour

- The whole page is about 0.3 MB compressed (app 87 KB, plant 24 KB, Three.js 204 KB), and the weather data is about 1 KB.
- The page appears as soon as the data arrives. The 3D plant fades in when it has loaded, so a slow connection never shows a blank screen.
- Voice questions upload about 16 kbit/s of audio. On a slow connection or in data-saver mode (3G or slower, under 1.5 Mbit/s, or saveData), the server skips generated speech, returns only the text (under 1 KB), and the browser reads it aloud with its built-in voice. In a test this cut a voice answer from about 12 s and 490 to 690 KB of download to about 6 s and no audio download.
- On faster connections the generated voice is sent at 16 kHz to keep it small.
- Weather and search responses are cached at the edge for 60 seconds and one hour.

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

## Interface notes

- **Light only, on purpose.** The page background takes the colour of the plant scene (cream, ice blue, dust yellow), so a dark theme would clash. The page declares `color-scheme: light`.
- **Keyboard and screen readers.** A skip link is the first control. The page heading reads "<place>: <air label>". Failures (search, load, microphone, report) use `role="alert"`; progress and success use `role="status"`. Controls are at least 44 px high and wide.
- **Stale search results are never shown.** Suggestions are kept with the text they answer, and a failed or aborted search clears them.
