import { describe, it, expect } from 'vitest';
import { INSIGHT_SYSTEM, InsightSchema, mergeInsight, buildInsightPrompt } from './insightSchema.ts';

const good = {
  sentence: 'My leaves feel dusty and heavy today.',
  actionPill: 'Keep windows shut',
  headline: 'Air is unhealthy right now',
  advice: 'Stay inside and run a purifier if you have one.',
};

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

const rules = {
  sentence: 'The air is calm today.',
  actionPill: 'Keep windows sealed',
  headline: 'Very unhealthy air: stay indoors',
  advice: 'Very unhealthy air right now. Avoid all outdoor activity.',
};
const calm = { ...rules, aqi: 40, temp: 22, fogActive: false, extremeHeat: false };
const ai = {
  sentence: 'My leaves feel the clean air.',
  actionPill: 'Enjoy the day',
  headline: 'Air is clean today',
  advice: 'A good day for a long walk.',
};

describe('mergeInsight', () => {
  it('forces the rule-based action when air is hazardous', () => {
    const risky = { ...good, actionPill: 'Go for a run' };
    expect(mergeInsight(risky, { ...calm, aqi: 320 }).actionPill).toBe('Keep windows sealed');
  });

  it('keeps every AI field on a safe day', () => {
    expect(mergeInsight({ ...ai, actionPill: 'Open a window' }, calm)).toEqual({ ...ai, actionPill: 'Open a window' });
  });

  it('replaces "open your windows" on a freezing foggy day (Anchorage)', () => {
    const merged = mergeInsight({ ...ai, headline: 'Open your windows now' }, { ...calm, temp: -11, fogActive: true });
    expect(merged.headline).toBe(rules.headline);
    expect(merged.advice).toBe(rules.advice); // "walk"
    expect(merged.sentence).toBe(ai.sentence);
  });

  it('replaces an invitation to open windows when the AQI is above fine (Riyadh, AQI 121)', () => {
    const merged = mergeInsight(
      { ...ai, actionPill: 'Open the windows', headline: 'Good time to open windows' },
      { ...calm, aqi: 121 },
    );
    expect(merged.actionPill).toBe(rules.actionPill);
    expect(merged.headline).toBe(rules.headline);
  });

  it('does not let fresh-air or outdoor-exercise text through in extreme heat', () => {
    const merged = mergeInsight(
      { ...ai, sentence: 'Time for fresh air!', advice: 'Go outside and jog.' },
      { ...calm, extremeHeat: true },
    );
    expect(merged.sentence).toBe(rules.sentence);
    expect(merged.advice).toBe(rules.advice);
  });

  it('leaves the wording alone at exactly AQI 100 and 6 C', () => {
    expect(
      mergeInsight({ ...ai, headline: 'Open a window for a while' }, { ...calm, aqi: 100, temp: 6 }).headline,
    ).toBe('Open a window for a while');
  });

  it('falls back to the rules when the AI names a different air band than the label', () => {
    const severe = { ...calm, aqi: 374 };
    expect(mergeInsight({ ...ai, headline: 'Severe air: stay in' }, severe).headline).toBe(rules.headline);
    expect(mergeInsight({ ...ai, sentence: 'The air is hazardous today.' }, severe).sentence).toBe(rules.sentence);
    expect(mergeInsight({ ...ai, advice: 'Unhealthy air, stay indoors please.' }, severe).advice).toBe(rules.advice);
    expect(mergeInsight({ ...ai, sentence: 'The air is moderate today.' }, severe).sentence).toBe(rules.sentence);
  });

  it('accepts the label word itself, in every band', () => {
    const words: [number, string][] = [
      [40, 'Good'],
      [80, 'Fine'],
      [150, 'Moderate'],
      [250, 'Unhealthy'],
      [350, 'Very unhealthy'],
      [450, 'Hazardous'],
    ];
    for (const [aqi, word] of words) {
      const text = `${word} air today, said the plant`;
      expect(mergeInsight({ ...ai, headline: text }, { ...calm, aqi }).headline, word).toBe(text);
    }
  });
});

describe('buildInsightPrompt', () => {
  it('contains only numeric facts, never user-supplied text', () => {
    const p = buildInsightPrompt({
      aqi: 90,
      pm25: 30,
      pm10: 50,
      no2: 20,
      temp: 22,
      humidity: 40,
      windSpeed: 5,
      precip: 0,
      localHour: 9,
      isTrap: true,
      isSolarWindow: false,
      regime: 'Smoky Haze',
    });
    expect(p).toContain('AQI 90');
    expect(p).toContain('trap yes');
  });

  it('says the sky is unknown when no condition is given', () => {
    const facts = {
      aqi: 40,
      pm25: 10,
      pm10: 20,
      no2: 5,
      temp: 22,
      humidity: 40,
      windSpeed: 5,
      precip: 0,
      localHour: 9,
      isTrap: false,
      isSolarWindow: true,
      regime: 'Clear Breeze',
    };
    expect(buildInsightPrompt(facts)).toContain('sky unknown');
    expect(buildInsightPrompt({ ...facts, condition: 'Light rain' })).toContain('sky Light rain');
  });

  it('gives the model the exact plain label and tells it to use only that word', () => {
    const facts = {
      aqi: 374,
      pm25: 200,
      pm10: 300,
      no2: 40,
      temp: 22,
      humidity: 40,
      windSpeed: 5,
      precip: 0,
      localHour: 9,
      isTrap: false,
      isSolarWindow: false,
      regime: 'Morning Smog',
    };
    expect(buildInsightPrompt(facts)).toContain('PLAIN LABEL: Very unhealthy');
    expect(buildInsightPrompt({ ...facts, aqi: 450 })).toContain('PLAIN LABEL: Hazardous');
    expect(INSIGHT_SYSTEM).toMatch(/use exactly that word/);
    expect(INSIGHT_SYSTEM).toMatch(/Never say "severe" or "hazardous" unless it is the label/);
  });
});
