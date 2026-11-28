import { describe, it, expect } from 'vitest';
import { getRoutineAdvice, plainAqiLabel } from '../utils/airQualityAdvice';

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
  it('treats AQI 334 as a severe emergency', () => {
    const advice = getRoutineAdvice({ aqi: 334 });
    expect(advice.headline).toMatch(/severe|hazard/i);
    expect(advice.walkAdvice).toMatch(/avoid/i);
    expect(advice.walkAdvice).toMatch(/indoors|sealed/i);
    expect(advice.trapWindowLabel).toBe('Now');
    expect(advice.safeWindowLabel).not.toMatch(/all day/i);
  });

  it('treats AQI 250 as very poor air', () => {
    const advice = getRoutineAdvice({ aqi: 250 });
    expect(advice.headline).toMatch(/very poor/i);
    expect(advice.walkAdvice).toMatch(/avoid outdoor exercise/i);
    expect(advice.walkAdvice).toMatch(/sealed/i);
    expect(advice.trapWindowLabel).toBe('Now');
  });

  it('limits exertion at AQI 180', () => {
    const advice = getRoutineAdvice({ aqi: 180 });
    expect(advice.headline).toMatch(/poor/i);
    expect(advice.walkAdvice).toMatch(/limit/i);
    expect(advice.walkAdvice).toMatch(/sensitive/i);
  });

  it('allows only short outings at AQI 120', () => {
    const advice = getRoutineAdvice({ aqi: 120 });
    expect(advice.headline).toMatch(/moderate/i);
    expect(advice.walkAdvice).toMatch(/short/i);
    expect(advice.walkAdvice).toMatch(/rush-hour/i);
  });

  it('keeps the trap nuance for 51-150', () => {
    const advice = getRoutineAdvice({ aqi: 120, isTrap: true });
    expect(advice.headline).toBe('Morning Smog Trap Active');
    expect(advice.trapWindowLabel).toBe('6:00 AM – 10:30 AM');
  });

  it('reports clean air all day at AQI 40', () => {
    const advice = getRoutineAdvice({ aqi: 40 });
    expect(advice.headline).toMatch(/pristine/i);
    expect(advice.safeWindowLabel).toBe('All Day Safe');
    expect(advice.walkAdvice).toMatch(/safe/i);
  });

  it('describes plain 51-100 air by time of day and by the solar window', () => {
    expect(getRoutineAdvice({ aqi: 80 })).toMatchObject({ headline: 'Satisfactory Air', safeWindowLabel: 'Today', trapWindowLabel: 'Nothing to avoid', walkAdvice: 'Air is acceptable for normal daytime activity.' });
    expect(getRoutineAdvice({ aqi: 80, isNight: true }).walkAdvice).toMatch(/evening stroll/);
    expect(getRoutineAdvice({ aqi: 80, isSolarWindow: true })).toMatchObject({ headline: 'Optimal Solar Ventilation Window', safeWindowLabel: '12:45 PM – 3:15 PM' });
  });

  it('uses the supplied windows, and starts the delayed walk at the best window', () => {
    const advice = getRoutineAdvice({ aqi: 80, isTrap: true, bestWindow: '1 PM - 4 PM', worstWindow: '6 AM - 9 AM' });
    expect(advice).toMatchObject({ safeWindowLabel: '1 PM - 4 PM', trapWindowLabel: '6 AM - 9 AM', walkAdvice: 'Delay walks until 1 PM.' });
    expect(getRoutineAdvice({ aqi: 120, isTrap: true }).walkAdvice).toBe('Delay walks until the 12:45 PM solar lift.');
    expect(getRoutineAdvice({ aqi: 80, isTrap: true }).walkAdvice).toBe('Delay walks until 12:45 PM.');
  });

  it('falls back to sensible windows for moderate air', () => {
    expect(getRoutineAdvice({ aqi: 120 })).toMatchObject({ safeWindowLabel: 'Wait for the midday solar lift', trapWindowLabel: 'Nothing to avoid' });
    expect(getRoutineAdvice({ aqi: 120, isSolarWindow: true }).safeWindowLabel).toBe('12:45 PM – 3:15 PM');
  });

  it('never calls air above 200 safe or normal', () => {
    for (const aqi of [201, 250, 334, 500]) {
      const advice = getRoutineAdvice({ aqi, isTrap: true, isSolarWindow: true });
      const text = [advice.headline, advice.safeWindowLabel, advice.trapWindowLabel, advice.walkAdvice].join(' ');
      expect(text).not.toMatch(/safe for normal daytime exercise/i);
      expect(text).not.toMatch(/normal conditions/i);
      expect(text).not.toMatch(/\bsafe\b/i);
    }
  });
});
