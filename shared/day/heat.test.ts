import { describe, expect, it } from 'vitest';
import { buildHeatDay, isExtremeHeat } from './heat.ts';
import { heatForecast } from './forecastBars.ts';

const desertDay = Array.from({ length: 24 }, (_, h) => (h < 8 ? 26 : h < 11 ? 33 : h < 17 ? 42 : h < 20 ? 34 : 28));

describe('extreme heat', () => {
  it('uses real temperature or feels-like', () => {
    expect(isExtremeHeat(36, 36)).toBe(true);
    expect(isExtremeHeat(33, 40)).toBe(true);
    expect(isExtremeHeat(31, 33)).toBe(false);
  });

  it.each([
    [34.9, 30, false],
    [35, 30, true],
    [20, 37.9, false],
    [20, 38, true],
    [34.9, 37.9, false],
    [35, 38, true],
    [-5, -5, false],
  ])('temperature %s with feels-like %s is extreme: %s', (temp, feels, extreme) => {
    expect(isExtremeHeat(temp, feels)).toBe(extreme);
  });

  it.each([
    [31.9, 'ok'],
    [32, 'hot'],
    [37.9, 'hot'],
    [38, 'extreme'],
  ])('an hour that feels like %s C is %s', (feels, level) => {
    const day = Array<number>(24).fill(20);
    day[12] = feels;
    expect(buildHeatDay(day, 0)!.slots[12].level).toBe(level);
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

  it('keeps the hot spell as it is while it is ahead or going on', () => {
    expect(buildHeatDay(desertDay, 8)!.worstWindow).toBe('11 AM - 5 PM');
    expect(buildHeatDay(desertDay, 12)!.saferWindow).toBe('Before 11 AM or after 5 PM');
  });

  it('labels a hot spell that is over as tomorrow, and says the rest of today is safer', () => {
    const d = buildHeatDay(desertDay, 20)!;
    expect(d.worstWindow).toBe('Tomorrow 11 AM - 5 PM');
    expect(d.saferWindow).toBe('Now, until 11 AM tomorrow');
    expect(d.summary).toBe('The hottest hours are tomorrow 11 AM - 5 PM. Stay out of the sun then.');
  });

  it('uses the hot run as the worst window when no hour is extreme', () => {
    const warm = Array.from({ length: 24 }, (_, h) => (h >= 12 && h < 16 ? 33 : 25));
    const d = buildHeatDay(warm, 8)!;
    expect(d.worstWindow).toBe('12 PM - 4 PM');
    expect(d.summary).toBe('The hottest hours are 12 PM - 4 PM. Stay out of the sun then.');
  });

  it('reports no heat on a mild day and rejects incomplete data', () => {
    expect(buildHeatDay(Array(24).fill(20), 12)!.worstWindow).toBeNull();
    expect(buildHeatDay([], 12)).toBeNull();
  });
});
