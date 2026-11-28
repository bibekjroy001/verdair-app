# Verdair

A talking plant that shows how clean the air is for any city in the world and answers spoken questions about air and health.

Live: https://verdair.vercel.app

## Screenshots

<p>
  <img src="docs/screenshots/01-home.jpg" width="32%" alt="Home" />
  <img src="docs/screenshots/02-details.jpg" width="32%" alt="Details" />
  <img src="docs/screenshots/03-report.jpg" width="32%" alt="Report form" />
</p>

## What it does
- **Search any city** (Open-Meteo plus OpenStreetMap, so states and regions work too). Live PM2.5, PM10, NO2, CO, temperature, humidity and wind come from Open-Meteo.
- **The plant reacts** to the air: sooty and drooping in smog, fresh in clean air, frosted in the cold.
- **Plain-language status**: one word (Good ... Hazardous), one sentence, and "what to do today" with best and worst times outside.
- **Voice**: tap the plant, ask a question out loud, hear the answer. Recording, speech-to-text, the answer and text-to-speech all run on the server (`/api/voice`).
- **Health risk questions**: "What disease spreads at this temperature here?" combines live weather with a rule-based risk list and a Claude answer. It describes risks from conditions, not outbreak reports, and never diagnoses.
- **Neighbourhood**: anonymous smoke reports (form or voice) are shared within 6 km for 24 hours, 3 per person per hour, and clearly marked unverified.
- **Winter smog**: season-aware advice and a forecast warning; warm-up advice never involves burning anything.
- **Remembers your day**: say your commute and cooking once and later answers use it (stored only in your browser).
- **Details panel**: pollution numbers, home tips, hourly forecast and a local smoke-report form.

## How the AI is kept honest
- Claude only sees numbers the server fetched for that city, never numbers from the browser.
- Safety limits are fixed in code (`src/utils/askRules.ts`). The AI can make a verdict stricter, never looser. The profile (child, elderly, asthma, runner) is read from the spoken question.
- Voice, typed questions and reports are protected by Vercel BotID, so scripts and bots are refused while real browsers pass without a puzzle.
- Questions pass a prompt-injection filter (`src/utils/security.ts`), are length-limited and rate-limited.
- If the AI is unavailable, rule-based advice is used and labelled as such.

## Stack
React 19, TypeScript, Vite, Tailwind 4, Three.js (plant), Vercel serverless (`api/` wraps `server/app.ts`), Claude (answers), Gemini (speech to text and text to speech), Vitest.

## Run it
```bash
npm install
cp .env.example .env   # add your keys
npm run dev            # app on :5173
npm run verify         # type-check + tests
```

## Environment variables
| Name | Used for |
|---|---|
| `ANTHROPIC_API_KEY` | Answers and the plant's sentence |
| `GEMINI_API_KEY` | Voice: speech to text and text to speech |
| `LLM_PRIMARY` | `claude` (default order if unset: Gemini first) |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | Upstash Redis for shared neighbourhood reports (added by the Vercel integration). Without it, reports live in server memory only |

Keys live only in `.env` (git-ignored) and in Vercel's environment settings.

## Layout
- `src/components/` UI (plant, status, voice, details)
- `src/utils/` pure logic: AQI, inversion model, health risks, ask rules, security
- `server/` API logic (weather, search, ask, voice); `api/` Vercel entry points
- `public/weather-plant-lab.html` the 3D plant
