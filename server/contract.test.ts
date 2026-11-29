import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LivePayloadSchema } from '../src/hooks/livePayloadSchema.ts';
import { handleRequest } from './app.ts';
import { isBlockedBot } from './platform/botGuard.ts';
import { fakeRequest, fakeResponse, openMeteoFixture, stubFetch } from './testHelpers.ts';

vi.mock('./platform/botGuard.ts', () => ({ isBlockedBot: vi.fn() }));

/** The API and the app are written separately; these tests fail if either side changes the shape alone. */
async function get(url: string) {
  const { res, reply } = fakeResponse();
  await handleRequest(fakeRequest({ url }), res);
  return reply;
}

beforeEach(() => {
  vi.mocked(isBlockedBot).mockResolvedValue(false);
  stubFetch([
    ['air-quality-api', openMeteoFixture.air],
    ['api.open-meteo.com', openMeteoFixture.weather],
  ]);
});

describe('client and server agree on the live payload', () => {
  it('accepts the real /api/weather/live response for an ordinary day', async () => {
    const reply = await get('/api/weather/live?lat=40.01&lon=10.01&name=Testville');
    const parsed = LivePayloadSchema.safeParse(reply.body);
    expect(parsed.error?.issues ?? []).toEqual([]);
    expect(parsed.data?.display.cards).toHaveLength(3);
    expect(parsed.data?.display.forecast?.bars).toHaveLength(24);
  });

  it('accepts the response in a heat wave, where the forecast and headline change', async () => {
    const hot = { current: { ...openMeteoFixture.weather.current, temperature_2m: 44, apparent_temperature: 46 } };
    stubFetch([
      ['air-quality-api', { current: { pm2_5: 8, pm10: 20, nitrogen_dioxide: 5, carbon_monoxide: 200, dust: 1 } }],
      ['api.open-meteo.com', { ...openMeteoFixture.weather, ...hot }],
    ]);
    const reply = await get('/api/weather/live?lat=41.02&lon=11.02&name=Hotville');
    const parsed = LivePayloadSchema.safeParse(reply.body);
    expect(parsed.error?.issues ?? []).toEqual([]);
    expect(parsed.data?.display.headline.label).toBe('Extreme heat');
  });

  it('rejects a payload that is missing the display block', async () => {
    const reply = await get('/api/weather/live?lat=42.03&lon=12.03&name=Oldville');
    const { display: _display, ...withoutDisplay } = reply.body as Record<string, unknown>;
    expect(LivePayloadSchema.safeParse(withoutDisplay).success).toBe(false);
  });
});

describe('the neighbourhood response carries everything the card and form render', () => {
  it('has the sentences, the breakdown, the note and the report types', async () => {
    const reply = await get('/api/community/nearby?lat=43.04&lon=13.04');
    const body = reply.body as {
      headline: string;
      breakdown: string[];
      note: string;
      categories: { id: string; label: string; description: string }[];
    };
    expect(body.headline).toMatch(/smoke reports/);
    expect(Array.isArray(body.breakdown)).toBe(true);
    expect(body.note).toMatch(/not verified/);
    expect(body.categories.length).toBeGreaterThan(0);
    expect(Object.keys(body.categories[0]).sort()).toEqual(['description', 'id', 'label']);
  });
});
