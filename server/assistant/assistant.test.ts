import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerQuestion, type AskFacts, type AskResult } from './ask.ts';
import { runAssistant } from './assistant.ts';
import { nearbySummary, submitReport, type CommunitySummary } from '../community/community.ts';
import { seasonInfo } from '../../shared/air/season.ts';

vi.mock('./ask.ts', () => ({ answerQuestion: vi.fn() }));
vi.mock('../community/community.ts', () => ({ nearbySummary: vi.fn(), submitReport: vi.fn() }));

const facts: AskFacts = {
  place: 'Delhi',
  aqi: 30,
  pm25: 10,
  pm10: 20,
  temp: 25,
  feelsLike: 25,
  humidity: 40,
  windSpeed: 5,
  localHour: 10,
  precip: 0,
  condition: 'Clear',
  fog: 'none',
  month: 'November',
  bestTime: 'now',
  worstTime: 'later',
};
const summary = (total: number): CommunitySummary => ({
  total,
  byCategory: {},
  newestMinutesAgo: null,
  radiusKm: 6,
  persistent: false,
});
const base: AskResult = { answer: 'Thanks, shared. Extra sentence.', verdict: 'go', source: 'gemini', facts };

const run = (question: string, overrides: Partial<AskFacts> = {}) =>
  runAssistant({ question, lat: 28.6, lon: 77.2, ip: '203.0.113.1', facts: { ...facts, ...overrides } });
const answerWith = (result: Partial<AskResult>) => vi.mocked(answerQuestion).mockResolvedValue({ ...base, ...result });

afterEach(() => vi.resetAllMocks());

describe('runAssistant context', () => {
  it('passes a model error straight back', async () => {
    vi.mocked(answerQuestion).mockResolvedValue({ error: 'bad' });
    vi.mocked(nearbySummary).mockResolvedValue(summary(0));
    expect(await run('hi')).toEqual({ error: 'bad' });
  });

  it('gives the model the neighbourhood summary and the real season', async () => {
    vi.mocked(nearbySummary).mockResolvedValue(summary(2));
    answerWith({});
    await run('How is the air?');
    const context = vi.mocked(answerQuestion).mock.calls[0][0].context;
    expect(context.community).toEqual(summary(2));
    expect(context.season).toBe(seasonInfo(28.6, 77.2, new Date().getUTCMonth()).note);
  });

  it.each([
    [149, false],
    [150, true],
    [151, true],
  ])('flags a dust storm only from PM10 of 150: %d is %s', async (pm10, dust) => {
    vi.mocked(nearbySummary).mockResolvedValue(summary(0));
    answerWith({});
    await run('How is the air?', { pm10, pm25: 10 });
    expect(/dust storm/.test(vi.mocked(answerQuestion).mock.calls[0][0].context.season)).toBe(dust);
  });

  it.each([
    [59, true],
    [60, false],
  ])('needs PM10 more than three times PM2.5: PM2.5 of %d with PM10 of 180 is a dust storm: %s', async (pm25, dust) => {
    vi.mocked(nearbySummary).mockResolvedValue(summary(0));
    answerWith({});
    await run('How is the air?', { pm10: 180, pm25 });
    expect(/dust storm/.test(vi.mocked(answerQuestion).mock.calls[0][0].context.season)).toBe(dust);
  });

  it('flags a dust storm instead of winter smog when coarse dust dominates', async () => {
    vi.mocked(nearbySummary).mockResolvedValue(summary(0));
    answerWith({});
    await run('How is the air?', { pm10: 400, pm25: 50 });
    expect(vi.mocked(answerQuestion).mock.calls[0][0].context.season).toMatch(/dust storm/);
    await run('How is the air?', { pm10: 400, pm25: 200 });
    expect(vi.mocked(answerQuestion).mock.calls[1][0].context.season).not.toMatch(/dust storm/);
    await run('How is the air?', { pm10: 120, pm25: 10 });
    expect(vi.mocked(answerQuestion).mock.calls[2][0].context.season).not.toMatch(/dust storm/);
  });
});

describe('voice reports', () => {
  it('returns normal answers untouched and files nothing', async () => {
    vi.mocked(nearbySummary).mockResolvedValue(summary(0));
    answerWith({});
    expect(await run('How is the air?')).toEqual(base);
    expect(submitReport).not.toHaveBeenCalled();
  });

  it.each(['Is someone burning waste nearby?', 'what is that smoke', 'Can you report this?'])(
    'does not file a report for a question: %s',
    async (question) => {
      vi.mocked(nearbySummary).mockResolvedValue(summary(0));
      answerWith({ report: 'waste_burning' });
      const result = (await run(question)) as AskResult;
      expect(result.report).toBeUndefined();
      expect(submitReport).not.toHaveBeenCalled();
    },
  );

  it('files a statement as a report and thanks the user with the first sentence', async () => {
    vi.mocked(nearbySummary).mockResolvedValue(summary(1));
    vi.mocked(submitReport).mockResolvedValue({ ok: true });
    answerWith({ report: 'waste_burning' });
    const result = (await run('Someone is burning garbage outside')) as AskResult;
    expect(submitReport).toHaveBeenCalledWith('waste_burning', 28.6, 77.2, '203.0.113.1');
    expect(result.answer).toBe('Thanks, shared. You are the first to report here today.');
    expect(result.report).toBe('waste_burning');
  });

  it('counts the other neighbours, with correct grammar', async () => {
    vi.mocked(submitReport).mockResolvedValue({ ok: true });
    answerWith({ report: 'diesel_genset' });
    vi.mocked(nearbySummary).mockResolvedValue(summary(2));
    expect(((await run('A generator is running')) as AskResult).answer).toMatch(/1 neighbour has also reported/);
    vi.mocked(nearbySummary).mockResolvedValue(summary(4));
    expect(((await run('A generator is running')) as AskResult).answer).toMatch(/3 neighbours have also reported/);
  });

  it('keeps non-Latin answers to the thank-you sentence, without the English tail', async () => {
    vi.mocked(nearbySummary).mockResolvedValue(summary(3));
    vi.mocked(submitReport).mockResolvedValue({ ok: true });
    answerWith({ report: 'waste_burning', answer: 'धन्यवाद। मैंने साझा किया।' });
    expect(((await run('कोई कचरा जला रहा है')) as AskResult).answer).toBe('धन्यवाद।');
  });

  it('tells the user when the report could not be saved, and drops the report flag', async () => {
    vi.mocked(nearbySummary).mockResolvedValue(summary(0));
    vi.mocked(submitReport).mockResolvedValue({ ok: false, status: 429, error: 'Slow down.' });
    answerWith({ report: 'waste_burning' });
    const result = (await run('Someone is burning garbage')) as AskResult;
    expect(result.answer).toBe('Slow down.');
    expect(result.report).toBeUndefined();
  });
});
