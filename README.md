# Verdair

[![CI](https://github.com/bibekjroy001/verdair-app/actions/workflows/ci.yml/badge.svg)](https://github.com/bibekjroy001/verdair-app/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

A talking plant that shows how clean the air is in any city and answers spoken questions about air, health and greener daily routines.

Live: https://verdair.bibek.co.in

Built for **PromptWars Challenge 06, Urban Air Quality Assistant**. The person it serves is a city resident who wants to know, in plain words, whether the air is safe right now and what to do about it.

## How it works

- **Live data.** The server reads PM2.5, PM10, NO2, CO, weather and boundary-layer height from Open-Meteo, turns them into an Indian CPCB AQI and maps them to one of 8 plant scenes (smog, clear, fog, haze, dust, rain, frost, heat).
- **Context-aware advice.** Place, local hour, season, temperature, the person's lifestyle and profile (child, elder, athlete, asthma) and neighbourhood reports within 6 km all feed the answer.
- **Safe by construction.** Fixed rules set a minimum verdict (go, caution, avoid). The AI words the advice and can only make it stricter.
- **Voice.** Tap the plant and ask a question. The server transcribes, answers from live data and speaks back.
- **Bot and abuse protection.** Vercel BotID, an optional Cloudflare Turnstile challenge and per-visitor rate limits guard the voice, ask and report routes.

The plant, its colour and the page background follow the weather at the chosen place. If live data is unavailable the app says so instead of showing a sample scene.

| | |
|---|---|
| <img src="docs/screenshots/gallery/riyadh-dust.jpg" alt="Riyadh" /><br>**Riyadh**: dust storm, AQI 532. | <img src="docs/screenshots/gallery/delhi-smog.jpg" alt="New Delhi" /><br>**New Delhi**: smog, AQI 221. |
| <img src="docs/screenshots/gallery/jakarta-rain.jpg" alt="Jakarta" /><br>**Jakarta**: rain showers. | <img src="docs/screenshots/gallery/reykjavik-clear.jpg" alt="Reykjavik" /><br>**Reykjavik**: clean air, AQI 8. |

**Assumptions**

- Open-Meteo is modelled data and can understate very local fog or smoke.
- CPCB breakpoints are applied to the current reading, not a 24-hour average.
- Neighbourhood reports are anonymous, unverified and always labelled that way.
- Health and routine advice is general guidance, not medical advice.

## Run it locally

Requires Node 24 or newer.

```bash
npm install
cp .env.example .env     # add your keys
npm run api              # API on http://127.0.0.1:3001 (reads .env)
npm run dev              # app on http://localhost:5173, proxies /api to the API
```

With no AI keys the app still runs on rule-based advice. Voice needs `GEMINI_API_KEY`. See `.env.example` for every variable.

## Checks

```bash
npm run verify    # tsc -b (strict), oxlint, then vitest
npm run test:watch # re-run tests as you save
npm run coverage  # vitest with a coverage gate
npm run build     # type-check, production build, then bundle the plant page
```

## Project layout

```
api/            Vercel entry points (two lines each)
server/         Router, upstream clients, limits, AI prompts (one module per job)
shared/         Types and pure rules used by both the server and the app
src/            React app: components/, hooks/, utils/; each test sits next to its code
public/plant/   The 3D plant page (plain ES modules, Three.js from a CDN; bundled by scripts/bundle-plant.mjs on build)
scripts/        Build and tooling scripts
docs/           ARCHITECTURE.md (flows, API, domain rules, security), DEPLOYMENT.md (domain, headers, DNS),
                TESTING.md, SECURITY_PLAN.md, INSPECTION_FINDINGS.md (review ledger)
```

## More

- [Architecture and API reference](docs/ARCHITECTURE.md)
- [Deployment, domain, headers and DNS](docs/DEPLOYMENT.md)
- [Testing guide](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [engineering rules](AGENTS.md), [security policy](SECURITY.md), [changelog](CHANGELOG.md)
- [MIT license](LICENSE)
