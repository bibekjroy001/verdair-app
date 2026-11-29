import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerQuestion, type AskContext, type AskFacts } from './ask.ts';
import { SIMPLE_STYLE_LINE } from './prompts.ts';
import { generateJson } from '../services/llm.ts';

vi.mock('../services/llm.ts', () => ({ generateJson: vi.fn() }));

const facts = {
  place: 'Pune',
  aqi: 80,
  pm25: 30,
  pm10: 50,
  temp: 28,
  feelsLike: 29,
  humidity: 50,
  windSpeed: 4,
  localHour: 9,
  precip: 0,
  condition: 'Clear',
  fog: 'none',
  month: 'November',
  bestTime: '10 AM - 2 PM',
  worstTime: '6 AM - 9 AM',
} as AskFacts;
const baseContext: AskContext = {
  season: 'winter',
  community: { total: 0, byCategory: {}, newestMinutesAgo: null, radiusKm: 6, persistent: false },
};

async function promptSentFor(context: AskContext): Promise<string> {
  vi.mocked(generateJson).mockResolvedValue({ data: { answer: 'Fine.' }, provider: 'claude' });
  await answerQuestion({ question: 'Is it safe to run?', facts, context });
  return vi.mocked(generateJson).mock.calls[0][1];
}

afterEach(() => vi.resetAllMocks());

describe('Simple answers', () => {
  it('adds the easy-words style line only when asked for', async () => {
    expect(await promptSentFor({ ...baseContext, simple: true })).toContain(SIMPLE_STYLE_LINE);
    vi.mocked(generateJson).mockClear();
    expect(await promptSentFor(baseContext)).not.toContain('STYLE: SIMPLE');
  });
});
