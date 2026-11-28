import { afterEach, describe, expect, it, vi } from 'vitest';
import { getInsight } from './insight.ts';
import { generateJson } from './llm.ts';
import type { InsightFacts } from '../src/utils/insightSchema.ts';

vi.mock('./llm.ts', () => ({ generateJson: vi.fn() }));

const facts: InsightFacts = { aqi: 120, pm25: 60, pm10: 90, no2: 20, temp: 25, humidity: 50, windSpeed: 5, precip: 0, localHour: 9, isTrap: true, isSolarWindow: false, regime: 'Smog', condition: 'Clear' };
const good = { sentence: 'The air feels heavy today.', actionPill: 'Mask up', headline: 'Smog is thick', advice: 'Keep windows shut this morning.' };

afterEach(() => vi.clearAllMocks());

describe('getInsight', () => {
  it('returns the validated insight and its provider', async () => {
    vi.mocked(generateJson).mockResolvedValue({ data: good, provider: 'claude' });
    expect(await getInsight(facts)).toEqual({ insight: good, provider: 'claude' });
  });

  it('asks with the facts in the prompt and a schema-based acceptance test', async () => {
    vi.mocked(generateJson).mockResolvedValue(null);
    await getInsight(facts);
    const [, prompt, accept] = vi.mocked(generateJson).mock.calls[0];
    expect(prompt).toContain('AQI 120');
    expect(accept(good)).toBe(true);
    expect(accept({ ...good, actionPill: '' })).toBe(false);
    expect(accept('junk')).toBe(false);
  });

  it('returns null when no provider answers', async () => {
    vi.mocked(generateJson).mockResolvedValue(null);
    expect(await getInsight(facts)).toBeNull();
  });
});
