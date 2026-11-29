# Verdair

[![CI](https://github.com/bibekjroy001/verdair-app/actions/workflows/ci.yml/badge.svg)](https://github.com/bibekjroy001/verdair-app/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

A talking plant that shows how clean the air is in any city and answers spoken questions about air, health and greener daily routines.

Live: https://verdair.bibek.co.in

## Chosen vertical

**PromptWars Challenge 06: Urban Air Quality Assistant.** The persona is a family or neighbourhood in a smog-hit city that wants to know, in plain words, whether the air is safe right now and what to change today. How each part of the brief is met:

| The brief asks for | Where Verdair does it |
|---|---|
| Help families and communities through winter smog | Live AQI verdict per city, stricter limits for children, older people and asthma, and anonymous neighbourhood smoke reports within 6 km |
| Low-emission daily routines | Routine and commute questions get one routine fitted to the person's lifestyle and today's cleanest time window |
| Indoor air quality hacks | Indoor questions get two tips from a fixed, vetted list (`server/assistant/prompts.ts`), also when the AI is down |
| Sustainable alternatives | Each routine answer names one alternative, such as metro instead of a car, or LPG instead of burning wood |
| Tailored to location and lifestyle | Place, local hour, season, weather, remembered lifestyle and nearby reports feed every answer |
| Explain the direct impact of choices | CO2 per km for each transport mode (`shared/advice/lowEmission.ts`) turns a change into grams saved, stated as an estimate |

## Approach and logic

1. **Facts first.** The server fetches live air and weather for the chosen place and builds one facts object (AQI, PM2.5, best and worst hour, season, nearby reports).
2. **Rules set the floor.** `shared/advice/askRules.ts` turns AQI and the person's group into a verdict (go, caution, avoid). Sensitive groups get lower limits.
3. **The AI explains, it does not decide.** The model gets only those facts plus fixed lists (indoor tips, transport CO2) and must answer in under 55 words. It may make the verdict stricter, never milder. Myth tips (steam, bowls of water, houseplants) are removed from its answer.
4. **Graceful fallback.** With no AI key, a timeout or a spent daily budget, the rule-based answer is used, so the app always gives safe advice.
5. **Memory stays in the browser.** Lifestyle facts the person says aloud are kept in local storage, shown on screen and removable with one tap.

## How it works

- **Live data.** The server reads PM2.5, PM10, NO2, CO, weather and boundary-layer height from Open-Meteo, turns them into an Indian CPCB AQI and maps them to one of 8 plant scenes (smog, clear, fog, haze, dust, rain, frost, heat).
- **Context-aware advice.** Place, local hour, season, temperature, the person's lifestyle and profile (child, elder, athlete, asthma) and neighbourhood reports within 6 km all feed the answer.
- **Safe by construction.** Fixed rules set a minimum verdict (go, caution, avoid). In answers the AI can only make that verdict stricter. In the daily advice it can only reword, and any wording that invites people outside in unsafe air is replaced by the rule-based text.
- **Voice or text.** Tap the plant and ask a question, or type it in the box under the plant. The server answers from live data. Every answer is also shown as text under the plant, so it works without sound or a microphone.
- **Accessible by choice.** A *High contrast* toggle (black text, white page, strong borders) and a *Simple answers* toggle (spoken answers in short, everyday words) sit in the header. Both are remembered in the browser. The page also has a skip link, a keyboard focus trap in dialogs, visible written answers in a live region and reduced-motion support in the 3D plant.
- **Human check at the door.** On the first visit a Cloudflare Turnstile challenge must be passed before the app loads. The server then sets a signed, HttpOnly pass cookie for 12 hours, and every API route refuses requests without it before touching weather, AI or storage. The API only answers on `verdair.bibek.co.in`. Vercel BotID and per-visitor rate limits add a second layer on the voice, ask and report routes.

The plant, its colour and the page background follow the weather at the chosen place. If live data is unavailable the app says so instead of showing a sample scene.

| | |
|---|---|
| <img src="docs/screenshots/gallery/riyadh-dust.jpg" alt="Riyadh" /><br>**Riyadh**: dust storm, AQI 532. | <img src="docs/screenshots/gallery/delhi-smog.jpg" alt="New Delhi" /><br>**New Delhi**: smog, AQI 221. |
| <img src="docs/screenshots/gallery/jakarta-rain.jpg" alt="Jakarta" /><br>**Jakarta**: rain showers. | <img src="docs/screenshots/gallery/reykjavik-clear.jpg" alt="Reykjavik" /><br>**Reykjavik**: clean air, AQI 8. |

## Assumptions

- Open-Meteo is modelled data and can understate very local fog or smoke.
- CPCB breakpoints are applied to the current reading, not a 24-hour average.
- Neighbourhood reports are anonymous, unverified and always labelled that way.
- Health and routine advice is general guidance, not medical advice.

## How it meets the evaluation criteria

| Criterion | Evidence |
| --- | --- |
| **Problem alignment** | Air pollution decides when it is safe to be outside. Verdair turns live readings into a verdict, health risks for the person asking and lower-emission routine changes with their CO2 effect, in words and by voice. |
| **Code quality** | Code is grouped by feature (`server/`, `shared/`, `src/components/<feature>`), with pure rules in `shared/` and one module per job. `npm run lint` fails on any warning, Prettier is enforced, and `docs/ARCHITECTURE.md` and `docs/DEPLOYMENT.md` explain how to extend it. |
| **Security** | CSP starts from `default-src 'none'` with no inline styles and one inline script (the 3D page's import map), pinned by hash; COOP, COEP, CORP and HSTS (preload) are set. Every API route needs a Turnstile pass cookie (signed, HttpOnly, Secure, SameSite=Strict) and only answers on `verdair.bibek.co.in`; a deployment without the key refuses everything. Voice, ask and report also use Vercel BotID and rate limits. User text goes through an input sanitizer before any AI call. See `SECURITY.md`. |
| **Efficiency** | Responses are cached by place, the 3D plant loads after the page paints and pauses when hidden, and software rendering gets a low-power mode. Lighthouse on the live site (29 Nov 2026): desktop performance 94 with 90 ms of blocking time; mobile 81 with 730 ms, because the 3D scene builds in one task of about a quarter of a second. |
| **Testing** | `npm run verify` runs the strict type-check, lint and over 1,200 tests in 92 files (rules, API routes, the human gate, hooks, components and axe accessibility checks). Coverage is 100% of lines, 99.7% of statements and 97.5% of branches; CI fails below 99% lines and also runs a dependency audit. |
| **Accessibility** | Lighthouse accessibility scores 100 on desktop and mobile. Semantic landmarks, skip link, 44 px touch targets, focus management, live regions, High contrast and Simple answers modes. |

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
                TESTING.md, SECURITY_PLAN.md
```

## More

- [Architecture and API reference](docs/ARCHITECTURE.md)
- [Deployment, domain, headers and DNS](docs/DEPLOYMENT.md)
- [Testing guide](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [engineering rules](AGENTS.md), [security policy](SECURITY.md), [changelog](CHANGELOG.md)
- [MIT license](LICENSE)
