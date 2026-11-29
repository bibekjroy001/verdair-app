import { describe, it, expect } from 'vitest';
import { calculateSubIndex, getCpcbCategory, calculateOverallAqi } from './cpcbAqi.ts';

describe('CPCB National Air Quality Index (NAQI) Calculation', () => {
  it('correctly calculates sub-indices for PM2.5 across breakpoints', () => {
    // 0-30 -> 0-50
    expect(calculateSubIndex(15, 'pm25')).toBe(25);
    expect(calculateSubIndex(30, 'pm25')).toBe(50);

    // 31-60 -> 51-100
    expect(calculateSubIndex(45, 'pm25')).toBe(75);
    expect(calculateSubIndex(60, 'pm25')).toBe(100);

    // 61-90 -> 101-200
    expect(calculateSubIndex(90, 'pm25')).toBe(200);

    // 91-120 -> 201-300
    expect(calculateSubIndex(120, 'pm25')).toBe(300);

    // 121-250 -> 301-400
    expect(calculateSubIndex(250, 'pm25')).toBe(400);

    // 251-380 -> 401-500
    expect(calculateSubIndex(380, 'pm25')).toBe(500);
  });

  it('correctly maps CPCB categories and health advisories', () => {
    expect(getCpcbCategory(40).category).toBe('Good');
    expect(getCpcbCategory(80).category).toBe('Satisfactory');
    expect(getCpcbCategory(150).category).toBe('Moderate');
    expect(getCpcbCategory(250).category).toBe('Poor');
    expect(getCpcbCategory(350).category).toBe('Very Poor');
    expect(getCpcbCategory(450).category).toBe('Severe');
    expect(getCpcbCategory(550).category).toBe('Severe+');
  });

  it('identifies dominant pollutant from multi-pollutant cocktail', () => {
    const result = calculateOverallAqi({
      pm25: 150, // sub-index ~ 323 (Very Poor)
      pm10: 80, // sub-index ~ 80 (Satisfactory)
      no2: 40, // sub-index ~ 50 (Good)
      co: 1.0, // sub-index ~ 50 (Good)
    });

    expect(result.dominantPollutant).toBe('pm25');
    expect(result.aqi).toBeGreaterThanOrEqual(320);
    expect(result.category.category).toBe('Very Poor');
  });

  it('counts a pollutant that was not measured as zero', () => {
    const result = calculateOverallAqi({ pm25: 45 });
    expect(result.subIndices).toEqual({ pm25: 75, pm10: 0, no2: 0, co: 0 });
    expect(result.aqi).toBe(75);
    expect(result.dominantPollutant).toBe('pm25');
  });

  it('puts an AQI that is not a number in the worst band', () => {
    expect(getCpcbCategory(Number.NaN).category).toBe('Severe+');
  });

  it('handles negative or out-of-range inputs safely', () => {
    expect(calculateSubIndex(-10, 'pm25')).toBe(0);
  });

  it('maps concentrations that fall in CPCB breakpoint gaps', () => {
    const readings = [30.05, 30.1, 31, 120.05];
    const values = readings.map((c) => calculateSubIndex(c, 'pm25'));

    expect(values.every((v) => v > 0)).toBe(true);
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
    }
  });

  it('extrapolates above the top breakpoint', () => {
    const atTop = calculateSubIndex(380, 'pm25');
    const above = calculateSubIndex(600, 'pm25');

    expect(above).toBeGreaterThan(atTop);
    expect(above).toBeLessThanOrEqual(800);
  });
});
