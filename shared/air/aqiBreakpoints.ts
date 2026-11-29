export type Pollutant = 'pm25' | 'pm10' | 'no2' | 'co';

/** One row of the CPCB table: a range of concentrations and the range of index values it maps to. */
export interface Breakpoint {
  concentrationLow: number;
  concentrationHigh: number;
  indexLow: number;
  indexHigh: number;
}

/**
 * The CPCB (India's Central Pollution Control Board) table for 24-hour averages.
 * Concentrations are in µg/m³, except CO which is in mg/m³.
 */
export const CPCB_BREAKPOINTS: Record<Pollutant, Breakpoint[]> = {
  pm25: [
    { concentrationLow: 0, concentrationHigh: 30, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 31, concentrationHigh: 60, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 61, concentrationHigh: 90, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 91, concentrationHigh: 120, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 121, concentrationHigh: 250, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 251, concentrationHigh: 380, indexLow: 401, indexHigh: 500 },
  ],
  pm10: [
    { concentrationLow: 0, concentrationHigh: 50, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 51, concentrationHigh: 100, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 101, concentrationHigh: 250, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 251, concentrationHigh: 350, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 351, concentrationHigh: 430, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 431, concentrationHigh: 550, indexLow: 401, indexHigh: 500 },
  ],
  no2: [
    { concentrationLow: 0, concentrationHigh: 40, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 41, concentrationHigh: 80, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 81, concentrationHigh: 180, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 181, concentrationHigh: 280, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 281, concentrationHigh: 400, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 401, concentrationHigh: 550, indexLow: 401, indexHigh: 500 },
  ],
  co: [
    { concentrationLow: 0, concentrationHigh: 1.0, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 1.1, concentrationHigh: 2.0, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 2.1, concentrationHigh: 10.0, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 10.1, concentrationHigh: 17.0, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 17.1, concentrationHigh: 34.0, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 34.1, concentrationHigh: 50.0, indexLow: 401, indexHigh: 500 },
  ],
};
