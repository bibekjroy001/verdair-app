import { describe, expect, it } from 'vitest';
import { calculateSubIndex } from './cpcbAqi.ts';
import type { Pollutant } from './aqiBreakpoints.ts';

// The CPCB National AQI table, typed in by hand (not read from the code under test): [pollutant, band start, index at start, band end, index at end].
// PM and NO2 in ug/m3, CO in mg/m3.
const CPCB: [Pollutant, number, number, number, number][] = [
  ['pm25', 0, 0, 30, 50],
  ['pm25', 31, 51, 60, 100],
  ['pm25', 61, 101, 90, 200],
  ['pm25', 91, 201, 120, 300],
  ['pm25', 121, 301, 250, 400],
  ['pm25', 251, 401, 380, 500],
  ['pm10', 0, 0, 50, 50],
  ['pm10', 51, 51, 100, 100],
  ['pm10', 101, 101, 250, 200],
  ['pm10', 251, 201, 350, 300],
  ['pm10', 351, 301, 430, 400],
  ['pm10', 431, 401, 550, 500],
  ['no2', 0, 0, 40, 50],
  ['no2', 41, 51, 80, 100],
  ['no2', 81, 101, 180, 200],
  ['no2', 181, 201, 280, 300],
  ['no2', 281, 301, 400, 400],
  ['no2', 401, 401, 550, 500],
  ['co', 0, 0, 1, 50],
  ['co', 1.1, 51, 2, 100],
  ['co', 2.1, 101, 10, 200],
  ['co', 10.1, 201, 17, 300],
  ['co', 17.1, 301, 34, 400],
  ['co', 34.1, 401, 50, 500],
];

describe('CPCB sub-index at every breakpoint', () => {
  it.each(CPCB)('%s band starts at %d with index %d', (pollutant, low, lowIndex) => {
    expect(calculateSubIndex(low, pollutant)).toBe(lowIndex);
  });

  it.each(CPCB)(
    '%s band starting at %d (index %d) ends at %d with index %d',
    (pollutant, _low, _lowIndex, high, highIndex) => {
      expect(calculateSubIndex(high, pollutant)).toBe(highIndex);
    },
  );

  it.each([
    ['pm25', 80, 166],
    ['pm25', 45, 75],
    ['pm10', 120, 114],
    ['no2', 30, 38],
    ['no2', 130, 150],
    ['co', 0.6, 30],
    ['co', 6, 150],
  ] as const)('%s at %d is %d, interpolated inside its band', (pollutant, concentration, expected) => {
    expect(calculateSubIndex(concentration, pollutant)).toBe(expected);
  });

  it.each([
    ['pm25', 30.5, 51],
    ['pm10', 50.5, 51],
    ['no2', 40.5, 51],
    ['co', 1.05, 51],
  ] as const)(
    '%s in the gap before a band (%d) is clamped to the start of that band (%d), never 0',
    (pollutant, concentration, expected) => {
      expect(calculateSubIndex(concentration, pollutant)).toBe(expected);
    },
  );

  it('continues the top band at its own slope above the table, and caps at 800', () => {
    expect(calculateSubIndex(381, 'pm25')).toBe(501);
    expect(calculateSubIndex(400, 'pm25')).toBe(515);
    expect(calculateSubIndex(100_000, 'pm25')).toBe(800);
  });

  it('treats a negative reading as zero', () => {
    expect(calculateSubIndex(-1, 'pm25')).toBe(0);
  });
});
