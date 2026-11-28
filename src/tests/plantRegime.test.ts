import { describe, expect, it } from 'vitest';
import { chooseRegime, plantStateFor, REGIME, type RegimeInput } from '../utils/plantRegime';

const base: RegimeInput = { aqi: 40, pm25: 10, temp: 22, feelsLike: 22, precip: 0, dust: 5, visibilityM: 20000, kind: 'clear', isTrap: false, localHour: 12 };
const pick = (o: Partial<RegimeInput>) => chooseRegime({ ...base, ...o });

describe('chooseRegime', () => {
  it('shows each real condition', () => {
    expect(pick({})).toBe(REGIME.CLEAR);
    expect(pick({ kind: 'rain', precip: 0.3 })).toBe(REGIME.RAIN);
    expect(pick({ precip: 0.2 })).toBe(REGIME.RAIN);
    expect(pick({ kind: 'fog', visibilityM: 300 })).toBe(REGIME.FOG);
    expect(pick({ visibilityM: 500 })).toBe(REGIME.FOG);
    expect(pick({ temp: 38, feelsLike: 38 })).toBe(REGIME.HEAT);
    expect(pick({ temp: 33, feelsLike: 40 })).toBe(REGIME.HEAT);
    expect(pick({ dust: 200 })).toBe(REGIME.DUST);
    expect(pick({ temp: -6 })).toBe(REGIME.FROST);
    expect(pick({ kind: 'snow', temp: 2 })).toBe(REGIME.FROST);
    expect(pick({ aqi: 300, pm25: 150 })).toBe(REGIME.SMOG);
    expect(pick({ aqi: 170, pm25: 70 })).toBe(REGIME.HAZE);
  });
  it('lets rain win over smog and smog win over fog', () => {
    expect(pick({ aqi: 300, kind: 'rain' })).toBe(REGIME.RAIN);
    expect(pick({ aqi: 300, kind: 'fog' })).toBe(REGIME.SMOG);
  });
});

describe('plantStateFor', () => {
  it('does not claim rain cleaned polluted air', () => {
    expect(plantStateFor(REGIME.RAIN, { aqi: 160, localHour: 12 }).sentence).toMatch(/still polluted/);
    expect(plantStateFor(REGIME.RAIN, { aqi: 20, localHour: 12 }).sentence).toMatch(/washing/);
  });
  it('returns the regime index it was asked for', () => {
    for (const r of Object.values(REGIME)) expect(plantStateFor(r, { aqi: 50, localHour: 12 }).regimeIndex).toBe(r);
  });
});