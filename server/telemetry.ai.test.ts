import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildAskFacts, fetchTelemetry, UpstreamError } from './telemetry.ts';
import { getInsight } from './insight.ts';
import { upstreamBudgetSpent } from './limits.ts';
import { openMeteoFixture as fx, stubFetch } from './testHelpers.ts';

vi.mock('./insight.ts', () => ({ getInsight: vi.fn() }));
vi.mock('./limits.ts', () => ({ upstreamBudgetSpent: vi.fn() }));

const insight = { sentence: 'My leaves feel the haze today.', actionPill: 'Go outside', headline: 'Haze is building', advice: 'Take a short walk at noon.' };
const hourly = (o: object) => ({ ...fx.weather.hourly, ...o });
const feed = (air: object = {}, weather: object = {}, hours: object = {}): [string, unknown][] => [
  ['air-quality-api', { current: { ...fx.air.current, ...air } }],
  ['api.open-meteo.com', { ...fx.weather, current: { ...fx.weather.current, ...weather }, hourly: hourly(hours) }],
];
const CLEAN = { pm2_5: 5, pm10: 15, nitrogen_dioxide: 5, carbon_monoxide: 200 };
const fogHours = (visibility: number) => Array.from({ length: 48 }, (_, i) => (i >= 9 && i <= 11 ? visibility : 10000));

let lat = 0;
const nextLat = () => (lat += 0.5);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-28T08:00:00Z'));
  vi.mocked(upstreamBudgetSpent).mockResolvedValue(false);
  vi.mocked(getInsight).mockResolvedValue(null);
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('ANTHROPIC_API_KEY', '');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('fog', () => {
  it('relabels the trap window with the fog span and the safe window as after the fog', async () => {
    stubFetch(feed(CLEAN, {}, { visibility: fogHours(100) }));
    const t = await fetchTelemetry(nextLat(), 10, false);
    expect(t.fog).toMatchObject({ level: 'dense', activeNow: false });
    expect(t.recommendations.routine.trapWindowLabel).toBe(`${t.fog!.span} (fog)`);
    expect(t.recommendations.routine.safeWindowLabel).toBe('After the fog clears');
  });

  it('leaves the advice alone for shallow fog', async () => {
    stubFetch(feed(CLEAN, {}, { visibility: fogHours(700) }));
    const t = await fetchTelemetry(nextLat(), 10, false);
    expect(t.fog?.level).toBe('shallow');
    expect(t.recommendations.routine.trapWindowLabel).toBe('Nothing to avoid');
    expect(t.recommendations.routine.safeWindowLabel).toBe('All Day Safe');
  });

  it('has no fog outlook on a clear day', async () => {
    stubFetch(feed(CLEAN));
    expect((await fetchTelemetry(nextLat(), 10, false)).fog).toBeNull();
  });
});

describe('AI insight', () => {
  it('replaces the wording but keeps the numbers, and records the provider', async () => {
    stubFetch(feed());
    vi.mocked(getInsight).mockResolvedValue({ insight, provider: 'claude' });
    const t = await fetchTelemetry(nextLat(), 11, true);
    expect(t.insightSource).toBe('claude');
    expect(t.plantState.sentence).toBe(insight.sentence);
    expect(t.recommendations.routine).toMatchObject({ headline: insight.headline, walkAdvice: insight.advice });
    expect(t.cpcbAqi).toBeGreaterThan(100);
  });

  it('sends the readings and AQI to the AI as facts', async () => {
    stubFetch(feed());
    await fetchTelemetry(nextLat(), 11, true);
    expect(getInsight).toHaveBeenCalledWith(expect.objectContaining({ pm25: 80, pm10: 120, temp: 22, localHour: 8 }));
  });

  it('keeps a hazardous air action pill from the rules, whatever the AI says', async () => {
    stubFetch(feed({ pm2_5: 400, pm10: 600 }));
    vi.mocked(getInsight).mockResolvedValue({ insight, provider: 'gemini' });
    const t = await fetchTelemetry(nextLat(), 11, true);
    expect(t.cpcbAqi).toBeGreaterThan(200);
    expect(t.plantState.actionPill).not.toBe('Go outside');
  });

  it('keeps extreme heat wording even when the AI answers', async () => {
    stubFetch(feed(CLEAN, { temperature_2m: 44, apparent_temperature: 46 }));
    vi.mocked(getInsight).mockResolvedValue({ insight, provider: 'gemini' });
    const t = await fetchTelemetry(nextLat(), 11, true);
    expect(t.insightSource).toBe('gemini');
    expect(t.recommendations.routine.headline).toMatch(/Extreme heat/);
    expect(t.plantState.sentence).not.toBe(insight.sentence);
  });

  it('uses normal advice, not heat advice, when the air is also bad', async () => {
    stubFetch(feed({}, { temperature_2m: 44, apparent_temperature: 46 }));
    const t = await fetchTelemetry(nextLat(), 11, false);
    expect(t.cpcbAqi).toBeGreaterThan(150);
    expect(t.recommendations.routine.headline).not.toMatch(/Extreme heat/);
  });

  it('does not call the AI when it is not allowed', async () => {
    stubFetch(feed());
    const t = await fetchTelemetry(nextLat(), 11, false);
    expect(getInsight).not.toHaveBeenCalled();
    expect(t.insightSource).toBe('rules');
  });
});

describe('caching and budget', () => {
  const refetches = async (withAi: boolean) => {
    const calls = stubFetch(feed());
    const y = nextLat();
    await fetchTelemetry(y, 12, withAi);
    vi.setSystemTime(Date.now() + 3 * 60_000);
    await fetchTelemetry(y, 12, withAi);
    return calls.length === 4;
  };

  it('retries soon after a rules-only answer', async () => {
    expect(await refetches(false)).toBe(true);
  });

  it('keeps an AI-worded answer for 15 minutes', async () => {
    vi.mocked(getInsight).mockResolvedValue({ insight, provider: 'gemini' });
    expect(await refetches(true)).toBe(false);
  });

  it('retries soon when AI is configured but failed, and keeps the answer when AI is not configured', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'k');
    expect(await refetches(true)).toBe(true);
    vi.stubEnv('GEMINI_API_KEY', '');
    expect(await refetches(true)).toBe(false);
  });

  it('refuses to call upstream once the hourly budget is spent, but still serves cached places', async () => {
    const calls = stubFetch(feed());
    const y = nextLat();
    await fetchTelemetry(y, 13, false);
    vi.mocked(upstreamBudgetSpent).mockResolvedValue(true);
    await expect(fetchTelemetry(y, 13, false)).resolves.toBeDefined();
    await expect(fetchTelemetry(nextLat(), 13, false)).rejects.toBeInstanceOf(UpstreamError);
    expect(calls).toHaveLength(2);
  });
});

describe('buildAskFacts', () => {
  it('summarises telemetry for the assistant, with the month from the clock', async () => {
    stubFetch(feed(CLEAN, {}, { visibility: fogHours(100) }));
    const f = await buildAskFacts('Delhi', nextLat(), 14);
    expect(f).toMatchObject({ place: 'Delhi', pm25: 5, temp: 22, localHour: 8, month: 'November', condition: expect.any(String) });
    expect(f.fog).toMatch(/fog expected today/i);
    expect(f.worstTime).toContain('(fog)');
  });

  it('says no fog is expected when there is none', async () => {
    stubFetch(feed(CLEAN));
    expect((await buildAskFacts('Delhi', nextLat(), 14)).fog).toBe('none expected in the next 24 hours');
  });

  it.each([
    [undefined, 'this place'],
    ['<b>Pune</b> & co', 'bPuneb  co'],
    ['!!!', 'this place'],
    ['x'.repeat(200), 'x'.repeat(80)],
  ])('cleans the place name %j', async (name, expected) => {
    stubFetch(feed());
    expect((await buildAskFacts(name, nextLat(), 14)).place).toBe(expected);
  });
});

