import { CPCB_BREAKPOINTS, US_EPA_PM25_BREAKPOINTS } from './aqiBreakpoints.ts';
import { getCpcbCategory, type AqiCategory } from './aqiCategories.ts';

export { getCpcbCategory };
export type { AqiCategory };

type Pollutant = 'pm25' | 'pm10' | 'no2' | 'co';
const POLLUTANTS: Pollutant[] = ['pm25', 'pm10', 'no2', 'co'];

export function calculateSubIndex(concentration: number, pollutant: Pollutant): number {
  if (concentration < 0) return 0;
  const table = CPCB_BREAKPOINTS[pollutant];
  if (!table || table.length === 0) return 0;

  const first = table[0];
  if (concentration < first.bLo) return 0;

  // CPCB ranges leave gaps (e.g. 30 -> 31). Pick the first range whose upper
  // bound covers the reading and clamp into it, so no concentration maps to 0.
  const bp = table.find((range) => concentration <= range.bHi);
  if (!bp) {
    // Above the top breakpoint: keep the existing proportional extrapolation.
    const top = table[table.length - 1];
    const rate = (top.iHi - top.iLo) / (top.bHi - top.bLo);
    return Math.min(Math.round(top.iHi + (concentration - top.bHi) * rate), 800);
  }

  const clamped = Math.max(bp.bLo, concentration);
  return Math.round(((bp.iHi - bp.iLo) / (bp.bHi - bp.bLo)) * (clamped - bp.bLo) + bp.iLo);
}

export function calculateUsEpaAqi(pm25: number): number {
  if (pm25 < 0) return 0;
  // The EPA truncates PM2.5 to 0.1 µg/m³, which also closes the gaps between its breakpoints (12.0 → 12.1).
  const c = Math.floor(pm25 * 10 + 1e-9) / 10;
  const bp = US_EPA_PM25_BREAKPOINTS.find((range) => c >= range.bLo && c <= range.bHi);
  if (bp) return Math.round(((bp.iHi - bp.iLo) / (bp.bHi - bp.bLo)) * (c - bp.bLo) + bp.iLo);
  const top = US_EPA_PM25_BREAKPOINTS[US_EPA_PM25_BREAKPOINTS.length - 1];
  return Math.min(Math.round(500 + (c - top.bHi)), 999);
}

export interface ComprehensiveAqiResult {
  aqi: number;
  dominantPollutant: Pollutant;
  subIndices: Record<Pollutant, number>;
  category: AqiCategory;
  usEpaAqi: number;
}

export function calculateOverallAqi(pollutants: { pm25: number; pm10?: number; no2?: number; co?: number }): ComprehensiveAqiResult {
  const subIndices = Object.fromEntries(
    POLLUTANTS.map((p) => [p, pollutants[p] === undefined ? 0 : calculateSubIndex(pollutants[p], p)]),
  ) as Record<Pollutant, number>;

  const dominantPollutant = POLLUTANTS.reduce((top, p) => (subIndices[p] > subIndices[top] ? p : top), 'pm25' as Pollutant);
  const aqi = subIndices[dominantPollutant];

  return { aqi, dominantPollutant, subIndices, category: getCpcbCategory(aqi), usEpaAqi: calculateUsEpaAqi(pollutants.pm25) };
}
