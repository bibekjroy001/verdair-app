import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from './app.ts';
import { runAssistant } from './assistant/assistant.ts';
import { isBlockedBot } from './platform/botGuard.ts';
import { speechConfigured } from './services/speech.ts';
import { fakeRequest, fakeResponse, openMeteoFixture, stubFetch, type Reply } from './testHelpers.ts';

vi.mock('./platform/botGuard.ts', () => ({ isBlockedBot: vi.fn() }));
vi.mock('./assistant/assistant.ts', () => ({ runAssistant: vi.fn() }));
vi.mock('./services/speech.ts', () => ({ speechConfigured: vi.fn(), transcribe: vi.fn(), synthesize: vi.fn() }));

async function call(options: Parameters<typeof fakeRequest>[0]): Promise<Reply> {
  const { res, reply } = fakeResponse();
  await handleRequest(fakeRequest(options), res);
  return reply;
}

let ipCounter = 0;
const freshIp = () => `192.0.2.${150 + ++ipCounter}`;
const post = (url: string, body: unknown, headers?: Record<string, string>) =>
  call({ method: 'POST', url, body, headers, ip: freshIp() });
const get = (url: string) => call({ url, ip: freshIp() });
let upstream: string[];

beforeEach(() => {
  vi.mocked(isBlockedBot).mockResolvedValue(false);
  vi.mocked(speechConfigured).mockReturnValue(true);
  vi.mocked(runAssistant).mockResolvedValue({
    answer: 'Stay in.',
    verdict: 'avoid',
    source: 'gemini',
    facts: {} as never,
  });
  upstream = stubFetch([
    ['air-quality-api', openMeteoFixture.air],
    ['api.open-meteo.com', openMeteoFixture.weather],
  ]);
});

describe('missing or blank coordinates are rejected, not read as (0, 0)', () => {
  it.each([
    '/api/community/nearby',
    '/api/community/nearby?lat=&lon=',
    '/api/community/nearby?lat=null&lon=null',
    '/api/community/nearby?lat=10',
    '/api/community/nearby?lat=%20&lon=%20',
  ])('nearby %s answers 400', async (url) => {
    expect(await get(url)).toMatchObject({ status: 400, body: { error: 'Pick a city first.' } });
  });

  it('still answers nearby for real coordinates, including 0 and 0', async () => {
    expect((await get('/api/community/nearby?lat=0&lon=0')).status).toBe(200);
    expect((await get('/api/community/nearby?lat=-12.5&lon=130.8')).status).toBe(200);
  });

  it.each([
    '/api/weather/live?lat=&lon=',
    '/api/weather/live?lat=%20&lon=5',
    '/api/weather/live?lat=5',
    '/api/weather/live?lon=5',
    '/api/weather/live?lat=null&lon=null',
  ])('weather %s answers 400', async (url) => {
    expect(await get(url)).toMatchObject({ status: 400, body: { error: 'Invalid coordinates.' } });
    expect(upstream).toHaveLength(0);
  });

  it('keeps the documented default place when no coordinates are sent at all', async () => {
    const reply = await get('/api/weather/live');
    expect(reply.status).toBe(200);
    expect(reply.body).toMatchObject({ location: { name: 'Active Airshed', lat: 28.6139, lon: 77.209 } });
  });

  it.each([
    { mode: 'gps', latitude: null, longitude: null },
    { mode: 'gps', latitude: '', longitude: '' },
    { mode: 'gps', latitude: 999, longitude: 0 },
    { mode: 'gps', latitude: 10 },
    { mode: 'gps', latitude: [10], longitude: [20] },
    { mode: 'gps' },
  ])('refuses a GPS fix that is sent but unusable: %j', async (body) => {
    expect(await post('/api/location/resolve', body)).toMatchObject({
      status: 400,
      body: { error: 'Invalid coordinates.' },
    });
  });

  it.each([{ mode: 'ip', latitude: null, longitude: null }, { latitude: '', longitude: '' }, {}])(
    'uses the default place for a non-GPS request: %j',
    async (body) => {
      const reply = await call({ method: 'POST', url: '/api/location/resolve', body, ip: '' });
      expect(reply).toMatchObject({ status: 200, body: { location: { id: 'delhi' } } });
    },
  );

  it('accepts numeric strings for a GPS fix', async () => {
    stubFetch([['reverse', { address: { city: 'Pune' } }]]);
    expect(
      (await post('/api/location/resolve', { mode: 'gps', latitude: '18.5204', longitude: '73.8567' })).body,
    ).toMatchObject({ location: { name: 'Pune', lat: 18.5204 } });
  });

  it.each([{ lat: null, lon: null }, { lat: '', lon: '' }, { lat: 'x', lon: 5 }, { lon: 5 }, {}])(
    'a report with %j answers 400 and saves nothing',
    async (where) => {
      expect(await post('/api/community/report', { category: 'waste_burning', ...where })).toMatchObject({
        status: 400,
        body: { error: 'Pick a city first.' },
      });
    },
  );

  it('still reports an unknown category before a bad place', async () => {
    expect(await post('/api/community/report', { category: 'hack', lat: null, lon: null })).toMatchObject({
      status: 400,
      body: { error: 'Unknown report type.' },
    });
  });

  it.each(['/api/ask', '/api/voice'])('%s with blank coordinates answers 400 before any upstream call', async (url) => {
    const body = { question: 'Can I run?', audio: 'QUJD', mime: 'audio/webm' };
    for (const where of [{ lat: null, lon: null }, { lat: '', lon: '' }, {}]) {
      expect(await post(url, { ...body, ...where })).toMatchObject({
        status: 400,
        body: { error: 'Pick a city and try again.' },
      });
    }
    expect(upstream).toHaveLength(0);
    expect(runAssistant).not.toHaveBeenCalled();
  });

  it('passes numeric-string coordinates to the assistant as numbers', async () => {
    await post('/api/ask', { question: 'Can I run?', lat: '28.61', lon: '77.2' });
    expect(runAssistant).toHaveBeenCalledWith(expect.objectContaining({ lat: 28.61, lon: 77.2 }));
  });
});

describe('typed questions must be strings', () => {
  it.each([{ text: 'hi' }, ['How is the air?'], 42, null, true, undefined])(
    'answers 400 for the question %j without any upstream call',
    async (question) => {
      expect(await post('/api/ask', { question, lat: 28.61, lon: 77.2 })).toMatchObject({
        status: 400,
        body: { error: 'Please type a question.' },
      });
      expect(upstream).toHaveLength(0);
      expect(runAssistant).not.toHaveBeenCalled();
    },
  );

  it('answers a real question', async () => {
    expect((await post('/api/ask', { question: 'Can I run?', lat: 28.61, lon: 77.2 })).status).toBe(200);
  });
});

describe('POST bodies must be declared as JSON', () => {
  const routes = ['/api/ask', '/api/voice', '/api/location/resolve', '/api/community/report'];

  it.each(routes)('%s answers 415 {"error":"Send JSON."} for text/plain', async (url) => {
    expect(await post(url, { question: 'hi', lat: 1, lon: 1 }, { 'content-type': 'text/plain' })).toMatchObject({
      status: 415,
      body: { error: 'Send JSON.' },
    });
    expect(runAssistant).not.toHaveBeenCalled();
  });

  it.each(routes)('%s answers 415 when no content type is sent', async (url) => {
    const req = fakeRequest({ method: 'POST', url, body: { lat: 1, lon: 1 }, ip: freshIp() });
    delete req.headers['content-type'];
    const { res, reply } = fakeResponse();
    await handleRequest(req, res);
    expect((await reply).status).toBe(415);
  });

  it('accepts a charset suffix and any letter case', async () => {
    const reply = await post(
      '/api/ask',
      { question: 'Can I run?', lat: 28.61, lon: 77.2 },
      { 'content-type': 'Application/JSON; charset=UTF-8' },
    );
    expect(reply.status).toBe(200);
  });

  it('does not ask GET requests for a content type', async () => {
    expect((await get('/api/location/search?q=zurich')).status).toBe(200);
  });
});
