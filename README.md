# AeroGuard AI 🛡️
> Urban Air Quality Assistant & Atmospheric Inversion Defense MVP (Challenge 6: PromptWars)

AeroGuard AI is a high-performance, scientifically rigorous urban air quality assistant built with React 19, TypeScript, Vite, and Tailwind CSS. It tackles the fatal flaw of generic air quality apps: **failing to account for diurnal atmospheric boundary layer physics (ground thermal traps vs convective clean-air windows) and personal clinical bio-dosimetry.**

---

## ⚡ Core Engineering Modules

### 1. Calculation & Physics Engines (`src/utils/`)
- **`cpcbAqi.ts`**: Implements the official Central Pollution Control Board (CPCB NAQI) piecewise linear sub-index formula:
  $$I = \left(\frac{I_{hi} - I_{lo}}{B_{hi} - B_{lo}}\right) \times (C - B_{lo}) + I_{lo}$$
  Maps criteria pollutants (PM2.5, PM10, NO2, CO) across standard categories (*Good, Satisfactory, Moderate, Poor, Very Poor, Severe, Severe+*) and computes simultaneous US EPA AQI comparisons.
- **`inversionEngine.ts`**: Diurnal planetary boundary layer model tracking nocturnal radiative cooling, morning ground thermal compression traps (06:00–10:30 AM, ~90–270m mixing layer), and peak convective solar dilution windows (12:45–15:15 PM, >1,200m mixing layer).
- **`bioDosimetry.ts`**: Clinical inhaled mass calculation:
  $$\text{BioDose } (\mu\text{g}) = V_E \times t \times C_{PM2.5} \times (1 - \eta_{\text{mask}})$$
  Calculates actual PM2.5 micrograms spared, deep alveolar penetration (62%), and Berkeley Earth cigarette equivalents avoided.
- **`crBoxMath.ts`**: Corsi-Rosenthal Box physics: fan airflow, multi-filter face velocity impedance, CADR (CFM & m³/h), room Air Changes per Hour (ACH), and particle decay kinetics ($t_{90\%} = \frac{\ln(10)}{\text{ACH}}$). Includes 4 frugal zero-cost indoor air containment protocols.
- **`security.ts`**: Multi-layer prompt injection guard, ChatML/delimiter tampering neutralization, HTML entity escaping, and civic incident report validator.

### 2. Telemetry & Intelligence Services (`src/services/`)
- **`openMeteoService.ts`**: Keyless, free global atmospheric telemetry fetching live PM2.5, PM10, NO2, CO, temperature, humidity, and wind speed with 15-minute `localStorage` caching and resilient offline scientific fallbacks for Delhi NCR, Beijing, Lahore, Salt Lake City, London, and New York.
- **`aiService.ts`**: Multi-model routing supporting:
  - Google Gemini 2.5 Flash / 1.5 Pro
  - Anthropic Claude 3.5 Sonnet
  - Zero-latency deterministic offline clinical fallback engine.

### 3. Reactive UI System (`src/components/`)
- **`Navbar.tsx`**: Location switcher, live telemetry cache status, theme toggle, and API key management modal.
- **`AqiRadar.tsx`**: Hero live CPCB card, criteria pollutant breakdown, and real-time inversion status banner.
- **`InversionTimeline.tsx`**: 24-hour visual bar chart of boundary layer height and hourly safety ratings.
- **`FamilyScheduler.tsx`**: Persona-tailored smog routines (*Infant/Toddler, Asthmatic, Commuter, Senior*).
- **`IndoorShieldLab.tsx`**: Interactive Corsi-Rosenthal CADR/ACH calculator + frugal indoor hacks.
- **`DirectImpactLedger.tsx`**: Dual-dividend counter displaying personal micrograms spared and community mitigation metrics.
- **`CitizenReportModal.tsx`**: 3-tap local emission hotspot incident logger with anti-tamper security validation.
- **`GeminiCoPilot.tsx`**: Multi-model interactive chat co-pilot with quick prompt chips.

---

## 🧪 Test Suite

Run unit and integration tests:
```bash
npm run test
# or
npx vitest run
```

All 21 tests across 5 test suites pass with 100% verification:
- `tests/cpcbAqi.test.ts`
- `tests/inversion.test.ts`
- `tests/bioDosimetry.test.ts`
- `tests/crBoxMath.test.ts`
- `tests/security.test.ts`

---

## 📦 Production Build & Footprint

Build the optimized production bundle:
```bash
npm run build
```

- Total bundle size (excluding `node_modules` and `dist`): **0.301 MB** (Strictly $< 2.0\text{ MB}$)
- Zero TypeScript compiler warnings or errors (`tsc -b`).
