import { describe, expect, it } from 'vitest';
import { buildHeatDay, isExtremeHeat } from '../utils/heat';
import { heatForecast } from '../utils/forecastBars';

const desertDay = Array.from({ length: 24 }, (_, h) => (h < 8 ? 26 : h < 11 ? 33 : h < 17 ? 42 : h < 20 ? 34 : 28));

describe('extreme heat', () => {
  it('uses real temperature or feels-like', () => {
    expect(isExtremeHeat(36, 36)).toBe(true);
    expect(isExtremeHeat(33, 40)).toBe(true);
    expect(isExtremeHeat(31, 33)).toBe(false);
  });

  it('finds the dangerous hours and the safer ones in a desert day', () => {
    const d = buildHeatDay(desertDay, 13)!;
    expect(d.worstWindow).toBe('11 AM - 5 PM');
    expect(d.saferWindow).toBe('Before 11 AM or after 5 PM');
    expect(d.summary).toMatch(/feels like 42/);
    const f = heatForecast(d);
    expect(f.bars[13].kind).toBe('bad');
    expect(f.bars[3].kind).toBe('good');
  });

  it('reports no heat on a mild day and rejects incomplete data', () => {
    expect(buildHeatDay(Array(24).fill(20), 12)!.worstWindow).toBeNull();
    expect(buildHeatDay([], 12)).toBeNull();
  });
});