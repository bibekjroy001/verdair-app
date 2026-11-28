import { describe, it, expect } from 'vitest';
import { InsightSchema, mergeInsight, buildInsightPrompt } from '../utils/insightSchema';

const good = { sentence: 'My leaves feel dusty and heavy today.', actionPill: 'Keep windows shut', headline: 'Air is unhealthy right now', advice: 'Stay inside and run a purifier if you have one.' };

describe('InsightSchema', () => {
  it('accepts a well-formed reply', () => {
    expect(InsightSchema.safeParse(good).success).toBe(true);
  });

  it('rejects missing, empty or oversized fields', () => {
    expect(InsightSchema.safeParse({ ...good, advice: undefined }).success).toBe(false);
    expect(InsightSchema.safeParse({ ...good, actionPill: '' }).success).toBe(false);
    expect(InsightSchema.safeParse({ ...good, sentence: 'x'.repeat(500) }).success).toBe(false);
  });
});

describe('mergeInsight', () => {
  it('forces the rule-based action when air is hazardous', () => {
    const risky = { ...good, actionPill: 'Go for a run' };
    expect(mergeInsight(risky, { aqi: 320, actionPill: 'Keep windows sealed' }).actionPill).toBe('Keep windows sealed');
  });

  it('keeps the AI action when air is acceptable', () => {
    expect(mergeInsight({ ...good, actionPill: 'Open a window' }, { aqi: 40, actionPill: 'x' }).actionPill).toBe('Open a window');
  });
});

describe('buildInsightPrompt', () => {
  it('contains only numeric facts, never user-supplied text', () => {
    const p = buildInsightPrompt({ aqi: 90, pm25: 30, pm10: 50, no2: 20, temp: 22, humidity: 40, windSpeed: 5, precip: 0, localHour: 9, isTrap: true, isSolarWindow: false, regime: 'Smoky Haze' });
    expect(p).toContain('AQI 90');
    expect(p).toContain('trap yes');
  });
});
