import { describe, it, expect } from 'vitest';
import { getRoutineAdvice, plainAqiLabel } from './airQualityAdvice.ts';

describe('plainAqiLabel', () => {
  it.each([
    [0, 'Good', 'good'],
    [50, 'Good', 'good'],
    [51, 'Fine', 'good'],
    [100, 'Fine', 'good'],
    [101, 'Moderate', 'ok'],
    [200, 'Moderate', 'ok'],
    [201, 'Unhealthy', 'bad'],
    [300, 'Unhealthy', 'bad'],
    [301, 'Very unhealthy', 'severe'],
    [400, 'Very unhealthy', 'severe'],
    [401, 'Hazardous', 'severe'],
    [999, 'Hazardous', 'severe'],
  ])('labels AQI %i as %s', (aqi, label, tone) => {
    expect(plainAqiLabel(aqi)).toEqual({ label, tone });
  });
});

describe('getRoutineAdvice', () => {
  it('treats AQI 334 as very unhealthy, the same word the page headline uses', () => {
    const advice = getRoutineAdvice({ aqi: 334 });
    expect(advice.headline).toBe('Very unhealthy air: stay indoors');
    expect(advice.walkAdvice).toMatch(/^Very unhealthy air right now/);
    expect(advice.walkAdvice).toMatch(/avoid/i);
    expect(advice.walkAdvice).toMatch(/indoors|sealed/i);
    expect(advice.worstWindowLabel).toBe('Now');
    expect(advice.safeWindowLabel).not.toMatch(/all day/i);
  });

  it('calls AQI above 400 hazardous', () => {
    expect(getRoutineAdvice({ aqi: 401 }).headline).toBe('Hazardous air: stay indoors');
  });

  it('treats AQI 250 as unhealthy air', () => {
    const advice = getRoutineAdvice({ aqi: 250 });
    expect(advice.headline).toBe('Unhealthy air: avoid going out');
    expect(advice.walkAdvice).toMatch(/avoid outdoor exercise/i);
    expect(advice.walkAdvice).toMatch(/sealed/i);
    expect(advice.worstWindowLabel).toBe('Now');
  });

  it('limits exertion at AQI 180 and still calls it moderate, like the page headline', () => {
    const advice = getRoutineAdvice({ aqi: 180 });
    expect(advice.headline).toBe('Moderate air: take it easy outside');
    expect(advice.walkAdvice).toMatch(/limit/i);
    expect(advice.walkAdvice).toMatch(/sensitive/i);
  });

  it('never names a band other than the plain label, at the edges of every band', () => {
    const others = ['Good', 'Fine', 'Moderate', 'Unhealthy', 'Very unhealthy', 'Hazardous'];
    for (const aqi of [101, 150, 151, 200, 201, 300, 301, 400, 401, 500]) {
      const { label } = plainAqiLabel(aqi);
      const advice = getRoutineAdvice({ aqi });
      const text = `${advice.headline} ${advice.walkAdvice}`;
      for (const other of others.filter((o) => o !== label)) {
        // "Unhealthy" is also inside "Very unhealthy", so look for the whole word with its neighbour.
        const hit = new RegExp(`(?<!very )\\b${other}\\b`, 'i').test(text);
        expect(hit, `${aqi} says ${other} but is ${label}`).toBe(false);
      }
    }
  });

  it('allows only short outings at AQI 120', () => {
    const advice = getRoutineAdvice({ aqi: 120 });
    expect(advice.headline).toBe('Moderate air: keep outings short');
    expect(advice.walkAdvice).toMatch(/short/i);
    expect(advice.walkAdvice).toMatch(/rush-hour/i);
  });

  it('keeps the trap nuance for 51-150', () => {
    const advice = getRoutineAdvice({ aqi: 120, isTrap: true });
    expect(advice.headline).toBe('Smog is trapped near the ground');
    expect(advice.worstWindowLabel).toBe('6:00 AM – 10:30 AM');
  });

  it('reports clean air all day at AQI 40', () => {
    const advice = getRoutineAdvice({ aqi: 40 });
    expect(advice.headline).toMatch(/clean air/i);
    expect(advice.safeWindowLabel).toBe('All Day Safe');
    expect(advice.walkAdvice).toMatch(/safe/i);
  });

  it('keeps clean air calm, by day and at night', () => {
    expect(getRoutineAdvice({ aqi: 30 }).walkAdvice).toBe('Air is clean and safe for all outdoor activities.');
    expect(getRoutineAdvice({ aqi: 30, isNight: true }).walkAdvice).toBe('Night air is clean; a light stroll is fine.');
  });

  it('describes plain 51-100 air by time of day and by the solar window', () => {
    expect(getRoutineAdvice({ aqi: 80 })).toMatchObject({
      headline: 'The air is fine',
      safeWindowLabel: 'Today',
      worstWindowLabel: 'Nothing to avoid',
      walkAdvice: 'Air is acceptable for normal daytime activity.',
    });
    expect(getRoutineAdvice({ aqi: 80, isNight: true }).walkAdvice).toMatch(/evening stroll/);
    expect(getRoutineAdvice({ aqi: 80, isSolarWindow: true })).toMatchObject({
      headline: 'Good time to open windows',
      safeWindowLabel: '12:45 PM – 3:15 PM',
    });
  });

  it('uses the supplied windows, and starts the delayed walk at the best window', () => {
    const advice = getRoutineAdvice({ aqi: 80, isTrap: true, bestWindow: '1 PM - 4 PM', worstWindow: '6 AM - 9 AM' });
    expect(advice).toMatchObject({
      safeWindowLabel: '1 PM - 4 PM',
      worstWindowLabel: '6 AM - 9 AM',
      walkAdvice: 'Delay walks until 1 PM.',
    });
    expect(getRoutineAdvice({ aqi: 120, isTrap: true }).walkAdvice).toBe('Delay walks until the 12:45 PM solar lift.');
    expect(getRoutineAdvice({ aqi: 80, isTrap: true }).walkAdvice).toBe('Delay walks until 12:45 PM.');
  });

  it('points a delayed walk at tomorrow once the best window has passed', () => {
    const advice = getRoutineAdvice({
      aqi: 120,
      isTrap: true,
      bestWindow: 'Tomorrow 12 PM - 6 PM',
      worstWindow: 'Tomorrow 5 AM - 11 AM',
    });
    expect(advice).toMatchObject({
      safeWindowLabel: 'Tomorrow 12 PM - 6 PM',
      worstWindowLabel: 'Tomorrow 5 AM - 11 AM',
      walkAdvice: 'Delay walks until tomorrow 12 PM.',
    });
  });

  it('falls back to sensible windows for moderate air', () => {
    expect(getRoutineAdvice({ aqi: 120 })).toMatchObject({
      safeWindowLabel: 'Wait for the midday solar lift',
      worstWindowLabel: 'Nothing to avoid',
    });
    expect(getRoutineAdvice({ aqi: 120, isSolarWindow: true }).safeWindowLabel).toBe('12:45 PM – 3:15 PM');
  });

  it('never calls air above 200 safe or normal', () => {
    for (const aqi of [201, 250, 334, 500]) {
      const advice = getRoutineAdvice({ aqi, isTrap: true, isSolarWindow: true });
      const text = [advice.headline, advice.safeWindowLabel, advice.worstWindowLabel, advice.walkAdvice].join(' ');
      expect(text).not.toMatch(/safe for normal daytime exercise/i);
      expect(text).not.toMatch(/normal conditions/i);
      expect(text).not.toMatch(/\bsafe\b/i);
    }
  });
});
