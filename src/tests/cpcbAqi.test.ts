import { describe, it, expect } from 'vitest';
import {
  calculateSubIndex,
  calculateUsEpaAqi,
  getCpcbCategory,
  calculateOverallAqi,
} from '../utils/cpcbAqi';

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
      pm10: 80,  // sub-index ~ 80 (Satisfactory)
      no2: 40,   // sub-index ~ 50 (Good)
      co: 1.0,   // sub-index ~ 50 (Good)
    });

    expect(result.dominantPollutant).toBe('pm25');
    expect(result.aqi).toBeGreaterThanOrEqual(320);
    expect(result.category.category).toBe('Very Poor');
  });

  it('computes US EPA AQI comparison accurately', () => {
    // US EPA: 0-12 ug/m3 is Good (0-50)
    expect(calculateUsEpaAqi(10)).toBeLessThanOrEqual(50);
    // US EPA: 55.5 - 150.4 is Unhealthy (151-200)
    expect(calculateUsEpaAqi(60)).toBeGreaterThanOrEqual(150);
  });

  it('handles negative or out-of-range inputs safely', () => {
    expect(calculateSubIndex(-10, 'pm25')).toBe(0);
    expect(calculateUsEpaAqi(-5)).toBe(0);
  });

  it('maps concentrations that fall in CPCB breakpoint gaps', () => {
    const readings = [30.05, 30.1, 31, 120.05];
    const values = readings.map((c) => calculateSubIndex(c, 'pm25'));

    expect(values.every((v) => v > 0)).toBe(true);
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
    }
  });

  it('never reports a US AQI of 0 for a real PM2.5 reading that falls between EPA breakpoints', () => {
    for (const gap of [12.05, 35.45, 55.45, 150.45, 250.45]) {
      expect(calculateUsEpaAqi(gap), `PM2.5 ${gap}`).toBeGreaterThan(0);
    }
    expect(calculateUsEpaAqi(12.05)).toBe(50);
    expect(calculateUsEpaAqi(35.45)).toBe(100);
  });

  it('keeps US AQI rising with PM2.5, including the boundaries and the extrapolated range', () => {
    const readings = [0, 12, 12.1, 35.4, 35.5, 55.4, 55.5, 150.4, 150.5, 250.4, 250.5, 500.4, 600, 5000];
    const values = readings.map(calculateUsEpaAqi);
    for (let i = 1; i < values.length; i++) expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
    expect(values[0]).toBe(0);
    expect(values.at(-1)).toBe(999);
  });

  it('extrapolates above the top breakpoint', () => {
    const atTop = calculateSubIndex(380, 'pm25');
    const above = calculateSubIndex(600, 'pm25');

    expect(above).toBeGreaterThan(atTop);
    expect(above).toBeLessThanOrEqual(800);
  });
});
