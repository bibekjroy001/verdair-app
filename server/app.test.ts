import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from './app.ts';
import { fakeRequest, fakeResponse, openMeteoFixture, stubFetch, type Reply } from './testHelpers.ts';

vi.mock('./platform/botGuard.ts', () => ({ isBlockedBot: async () => false }));
vi.mock('./assistant/assistant.ts', () => ({
  runAssistant: async () => ({ answer: 'Keep windows closed.', verdict: 'avoid' }),
}));

async function call(options: Parameters<typeof fakeRequest>[0]): Promise<Reply> {
  const { res, reply } = fakeResponse();
  await handleRequest(fakeRequest(options), res);
  return reply;
}

beforeEach(() => {
  stubFetch([
    ['air-quality-api', openMeteoFixture.air],
    ['api.open-meteo.com', openMeteoFixture.weather],
  ]);
});

describe('routing and methods', () => {
  it('answers unknown paths with 404', async () => {
    expect((await call({ url: '/api/nope' })).status).toBe(404);
  });
  it('refuses methods other than GET, HEAD and POST', async () => {
    expect((await call({ method: 'DELETE', url: '/api/weather/live?lat=1&lon=1' })).status).toBe(405);
  });
  it('does not accept POST on read-only routes', async () => {
    expect((await call({ method: 'POST', url: '/api/weather/live?lat=1&lon=1' })).status).toBe(404);
  });
  it('gives cross-site preflights no CORS permission', async () => {
    const reply = await call({ method: 'OPTIONS', url: '/api/ask' });
    expect(reply.status).toBe(204);
    expect(reply.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('input validation', () => {
  it.each([
    ['/api/weather/live?lat=999&lon=0'],
    ['/api/weather/live?lat=abc&lon=0'],
    ['/api/community/nearby?lat=0&lon=181'],
  ])('rejects bad coordinates on %s', async (url) => {
    expect((await call({ url })).status).toBe(400);
  });

  it('rejects an oversized body with 413', async () => {
    const reply = await call({
      method: 'POST',
      url: '/api/location/resolve',
      rawBody: `{"a":"${'x'.repeat(700_000)}"}`,
    });
    expect(reply.status).toBe(413);
  });

  it('rejects malformed JSON with 400', async () => {
    expect((await call({ method: 'POST', url: '/api/community/report', rawBody: '{nope' })).status).toBe(400);
  });

  describe('voice recordings', () => {
    const REFUSED = 'That recording could not be used. Please try again.';
    const voice = (audio: string, mime: string) =>
      call({ method: 'POST', url: '/api/voice', body: { lat: 1, lon: 1, audio, mime } });

    beforeEach(() => {
      vi.stubEnv('GEMINI_API_KEY', 'test');
    });

    it('rejects a non-audio type before it reaches the speech model', async () => {
      const reply = await voice('QUJD', 'text/html');
      expect(reply).toMatchObject({ status: 400, body: { error: REFUSED } });
    });

    it('rejects audio one character over the size cap, but lets the cap itself through to transcription', async () => {
      expect(await voice('A'.repeat(400_001), 'audio/webm')).toMatchObject({ status: 400, body: { error: REFUSED } });
      // 400,000 passes validation; the stubbed speech service then fails, which is a 502, not the 400 above.
      expect((await voice('A'.repeat(400_000), 'audio/webm')).status).toBe(502);
    });
  });

  it('caps the place name echoed back at 80 characters', async () => {
    const reply = await call({ url: `/api/weather/live?lat=10.5&lon=20.5&name=${'a'.repeat(500)}` });
    expect((reply.body as { location: { name: string } }).location.name).toHaveLength(80);
  });
});

describe('rate limits', () => {
  it('blocks a visitor after 120 weather requests a minute, but not another visitor', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 121; i++) statuses.push((await call({ url: '/api/weather/live?lat=999&lon=0' })).status);
    expect(statuses.slice(0, 120).every((status) => status === 400)).toBe(true);
    expect(statuses[120]).toBe(429);
    expect((await call({ url: '/api/weather/live?lat=999&lon=0', ip: '203.0.113.2' })).status).toBe(400);
  });

  it('ignores a spoofed X-Forwarded-For when choosing the bucket', async () => {
    for (let i = 0; i < 120; i++) await call({ url: '/api/weather/live?lat=999&lon=0' });
    const req = fakeRequest({ url: '/api/weather/live?lat=999&lon=0' });
    req.headers['x-forwarded-for'] = '1.2.3.4';
    const { res, reply } = fakeResponse();
    await handleRequest(req, res);
    expect((await reply).status).toBe(429);
  });
});

describe('live weather', () => {
  it('returns real-shaped telemetry for valid coordinates', async () => {
    const reply = await call({ url: '/api/weather/live?lat=28.61&lon=77.2&name=Delhi' });
    const body = reply.body as { cpcbAqi: number; location: { name: string }; plantState: { regimeIndex: number } };
    expect(reply.status).toBe(200);
    expect(body.location.name).toBe('Delhi');
    // Fixture PM2.5 80 sits in the 61-90 band: 101 + (80 - 61) * 99 / 29 = 165.86, which rounds to 166 and outranks PM10 (114).
    expect(body.cpcbAqi).toBe(166);
    expect(reply.headers['cache-control']).toBe('private, max-age=60');
  });

  it('answers 502 with a calm message when the weather source is down', async () => {
    stubFetch([['air-quality-api', {}, 500]]);
    const reply = await call({ url: '/api/weather/live?lat=-40.123&lon=-70.456' });
    expect(reply.status).toBe(502);
    expect(JSON.stringify(reply.body)).not.toMatch(/Open-Meteo|stack|at /);
  });
});

describe('questions and reports', () => {
  it('answers a typed question', async () => {
    const reply = await call({
      method: 'POST',
      url: '/api/ask',
      body: { question: 'Can I run today?', lat: 28.61, lon: 77.2, name: 'Delhi' },
    });
    expect(reply.status).toBe(200);
    expect(reply.body).toMatchObject({ verdict: 'avoid' });
  });

  it('stores a report, shows it nearby, and limits one visitor to 3 an hour', async () => {
    const where = { lat: 12.34, lon: 56.78 };
    const send = () =>
      call({ method: 'POST', url: '/api/community/report', body: { category: 'waste_burning', ...where } });
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(429);

    const nearby = await call({ url: `/api/community/nearby?lat=${where.lat}&lon=${where.lon}` });
    expect((nearby.body as { total: number }).total).toBe(3);
  });

  it('rejects an unknown report category', async () => {
    const reply = await call({
      method: 'POST',
      url: '/api/community/report',
      body: { category: 'hack', lat: 1, lon: 1 },
    });
    expect(reply.status).toBe(400);
  });
});
