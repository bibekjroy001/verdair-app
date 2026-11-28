import { describe, it, expect } from 'vitest';
import { getRoutineAdvice } from '../utils/airQualityAdvice';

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
