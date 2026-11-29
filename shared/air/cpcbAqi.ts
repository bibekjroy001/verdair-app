import { CPCB_BREAKPOINTS, type Breakpoint, type Pollutant } from './aqiBreakpoints.ts';
import { getCpcbCategory, type AqiCategory } from './aqiCategories.ts';

export { getCpcbCategory };
export type { AqiCategory };

const POLLUTANTS: Pollutant[] = ['pm25', 'pm10', 'no2', 'co'];

/** The CPCB scale ends at 500. Readings above its table are extended past that, but never above this. */
const MAX_SUB_INDEX = 800;

/** Index value inside one table row, found by drawing a straight line from the row's low end to its high end. */
function interpolate(row: Breakpoint, concentration: number): number {
  const indexPerUnit = (row.indexHigh - row.indexLow) / (row.concentrationHigh - row.concentrationLow);
  return Math.round(indexPerUnit * (concentration - row.concentrationLow) + row.indexLow);
}

/** Above the top of the table, keep going along the slope of the last row. */
function extrapolateAboveTable(table: Breakpoint[], concentration: number): number {
  const lastRow = table[table.length - 1];
  const indexPerUnit = (lastRow.indexHigh - lastRow.indexLow) / (lastRow.concentrationHigh - lastRow.concentrationLow);
  const index = lastRow.indexHigh + (concentration - lastRow.concentrationHigh) * indexPerUnit;
  return Math.min(Math.round(index), MAX_SUB_INDEX);
}

export function calculateSubIndex(concentration: number, pollutant: Pollutant): number {
  if (concentration < 0) return 0;
  const table = CPCB_BREAKPOINTS[pollutant];

  // The CPCB rows leave small gaps (for example 30 to 31). Use the first row whose upper end covers the reading
  // and treat the reading as at least the row's lower end, so no concentration maps to 0.
  const row = table.find((candidate) => concentration <= candidate.concentrationHigh);
  if (!row) return extrapolateAboveTable(table, concentration);
  return interpolate(row, Math.max(row.concentrationLow, concentration));
}

export interface ComprehensiveAqiResult {
  aqi: number;
  dominantPollutant: Pollutant;
  subIndices: Record<Pollutant, number>;
  category: AqiCategory;
}

type Pollutants = { pm25: number; pm10?: number; no2?: number; co?: number };

/** The overall AQI is the highest sub-index of the pollutants we have readings for. */
export function calculateOverallAqi(pollutants: Pollutants): ComprehensiveAqiResult {
  const subIndexOf = (pollutant: Pollutant): number => {
    const concentration = pollutants[pollutant];
    return concentration === undefined ? 0 : calculateSubIndex(concentration, pollutant);
  };
  const subIndices: Record<Pollutant, number> = {
    pm25: subIndexOf('pm25'),
    pm10: subIndexOf('pm10'),
    no2: subIndexOf('no2'),
    co: subIndexOf('co'),
  };

  const dominantPollutant = POLLUTANTS.reduce<Pollutant>(
    (top, pollutant) => (subIndices[pollutant] > subIndices[top] ? pollutant : top),
    'pm25',
  );
  const aqi = subIndices[dominantPollutant];

  return { aqi, dominantPollutant, subIndices, category: getCpcbCategory(aqi) };
}
