import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from './app.ts';
import { isBlockedBot } from './botGuard.ts';
import { fakeRequest, fakeResponse, openMeteoFixture, stubFetch, type Reply } from './testHelpers.ts';

vi.mock('./botGuard.ts', () => ({ isBlockedBot: vi.fn() }));

async function call(options: Parameters<typeof fakeRequest>[0]): Promise<Reply> {
  const { res, reply } = fakeResponse();
  await handleRequest(fakeRequest(options), res);
  return reply;
}

let n = 0;
const freshIp = () => `192.0.2.${100 + ++n}`;

beforeEach(() => {
  vi.mocked(isBlockedBot).mockResolvedValue(false);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  stubFetch([['air-quality-api', openMeteoFixture.air], ['api.open-meteo.com', openMeteoFixture.weather]]);
});

describe('place search and resolve', () => {
  it('returns matching places with a one-hour public cache', async () => {
    const reply = await call({ url: '/api/location/search?q=zurich', ip: freshIp() });
    expect(reply.status).toBe(200);
    expect((reply.body as { results: { name: string }[] }).results[0].name).toBe('Zurich');
    expect(reply.headers['cache-control']).toContain('s-maxage=3600');
  });

  it('returns no results for a missing query', async () => {
    expect((await call({ url: '/api/location/search', ip: freshIp() })).body).toEqual({ results: [] });
  });

  it('limits searches to 120 a minute per visitor', async () => {
    const ip = freshIp();
    let last = 0;
    for (let i = 0; i < 121; i++) last = (await call({ url: '/api/location/search?q=a', ip })).status;
    expect(last).toBe(429);
  });

  it('resolves a GPS fix to a named place', async () => {
    stubFetch([['reverse', { address: { city: 'Guwahati', state: 'Assam' } }]]);
    const reply = await call({ method: 'POST', url: '/api/location/resolve', body: { mode: 'gps', latitude: 26.14, longitude: 91.73 }, ip: freshIp() });
    expect(reply.body).toMatchObject({ location: { id: 'gps', name: 'Guwahati, Assam' } });
  });

  it('falls back to New Delhi for a visitor with no usable location', async () => {
    const reply = await call({ method: 'POST', url: '/api/location/resolve', body: {}, ip: '' });
    expect(reply.body).toMatchObject({ location: { id: 'delhi' } });
  });

  it('answers 400 for a bad resolve body and 429 after the limit', async () => {
    const ip = freshIp();
    expect((await call({ method: 'POST', url: '/api/location/resolve', rawBody: '{x', ip })).status).toBe(400);
    let last = 0;
    for (let i = 0; i < 121; i++) last = (await call({ method: 'POST', url: '/api/location/resolve', body: {}, ip })).status;
    expect(last).toBe(429);
  });
});

describe('weather and nearby limits', () => {
  it('defaults to New Delhi when no coordinates are given', async () => {
    const reply = await call({ url: '/api/weather/live', ip: freshIp() });
    expect(reply.body).toMatchObject({ location: { name: 'Active Airshed', lat: 28.6139, lon: 77.209 } });
  });

  it('limits nearby lookups to 120 a minute per visitor', async () => {
    const ip = freshIp();
    let last = 0;
    for (let i = 0; i < 121; i++) last = (await call({ url: '/api/community/nearby?lat=1&lon=1', ip })).status;
    expect(last).toBe(429);
  });

  it('summarises reports near a point', async () => {
    const reply = await call({ url: '/api/community/nearby?lat=-10&lon=-10', ip: freshIp() });
    expect(reply.body).toMatchObject({ total: 0, radiusKm: 6 });
  });
});

describe('reports', () => {
  it('refuses bots with 403', async () => {
    vi.mocked(isBlockedBot).mockResolvedValue(true);
    expect((await call({ method: 'POST', url: '/api/community/report', body: { category: 'waste_burning', lat: 5, lon: 5 }, ip: freshIp() })).status).toBe(403);
  });

  it('answers with the saved status and a fresh summary', async () => {
    const reply = await call({ method: 'POST', url: '/api/community/report', body: { category: 'waste_burning', lat: 5.5, lon: 5.5 }, ip: freshIp() });
    expect(reply.body).toMatchObject({ ok: true, summary: { total: 1 } });
  });
});

describe('failures', () => {
  const brokenUpstream = () => {
    globalThis.fetch = (async () => new Response('<html>', { status: 200 })) as typeof fetch;
  };

  it('answers 500 without leaking details on an unexpected error', async () => {
    brokenUpstream();
    const reply = await call({ url: '/api/weather/live?lat=51.5&lon=-0.1', ip: freshIp() });
    expect(reply).toMatchObject({ status: 500, body: { error: 'Internal Server Error' } });
  });

  it('just ends the response when headers were already sent', async () => {
    brokenUpstream();
    const { res, reply } = fakeResponse();
    (res as { headersSent: boolean }).headersSent = true;
    await handleRequest(fakeRequest({ url: '/api/weather/live?lat=52.5&lon=-0.1', ip: freshIp() }), res);
    expect((await reply).body).toBeNull();
  });

  it('handles a request with no URL', async () => {
    const req = fakeRequest({ url: '' });
    req.url = undefined;
    const { res, reply } = fakeResponse();
    await handleRequest(req, res);
    expect((await reply).status).toBe(404);
  });

  it('handles a request with no method', async () => {
    const req = fakeRequest({ url: '/api/ask' });
    req.method = undefined;
    const { res, reply } = fakeResponse();
    await handleRequest(req, res);
    expect((await reply).status).toBe(405);
  });
});
