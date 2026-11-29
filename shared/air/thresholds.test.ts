import { describe, expect, it } from 'vitest';
import { AQI, isNightHour, isWindowWeather } from './thresholds.ts';

describe('isNightHour', () => {
  it.each([
    [0, true],
    [3, true],
    [4, true],
    [5, true],
    [6, false],
    [7, false],
    [12, false],
    [18, false],
    [19, false],
    [20, true],
    [21, true],
    [22, true],
    [23, true],
  ])('hour %d is night: %s', (hour, night) => {
    expect(isNightHour(hour)).toBe(night);
  });
});

describe('isWindowWeather', () => {
  it.each([
    [undefined, true],
    [5, false],
    [5.1, true],
    [15, true],
    [29.9, true],
    [30, false],
    [-11, false],
    [44, false],
  ])('%s degrees allows opening a window: %s', (temp, allowed) => {
    expect(isWindowWeather(temp)).toBe(allowed);
  });
});

describe('AQI cut-offs', () => {
  it('are the documented CPCB category limits', () => {
    expect([AQI.GOOD, AQI.FINE, AQI.POOR, AQI.UNHEALTHY, AQI.VERY_UNHEALTHY, AQI.HAZARDOUS]).toEqual([
      50, 100, 150, 200, 300, 400,
    ]);
    expect([AQI.SMOG_SCENE, AQI.TRAPPED_SMOG]).toEqual([250, 180]);
  });
});
