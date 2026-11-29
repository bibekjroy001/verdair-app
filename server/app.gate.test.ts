import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from './app.ts';
import { passCookie } from './platform/humanPass.ts';
import { GATE_ACTION } from '../shared/input/gate.ts';
import { fakeRequest, fakeResponse, type Reply } from './testHelpers.ts';

vi.mock('./platform/botGuard.ts', () => ({ isBlockedBot: async () => false }));

async function call(options: Parameters<typeof fakeRequest>[0]): Promise<Reply> {
  const { res, reply } = fakeResponse();
  await handleRequest(fakeRequest(options), res);
  return reply;
}

const GATED = [
  { url: '/api/weather/live?lat=28.6&lon=77.2' },
  { url: '/api/location/search?q=delhi' },
  { url: '/api/community/nearby?lat=28.6&lon=77.2' },
  { method: 'POST', url: '/api/location/resolve', body: {} },
  { method: 'POST', url: '/api/ask', body: { question: 'hi', lat: 28.6, lon: 77.2 } },
  { method: 'POST', url: '/api/voice', body: {} },
  { method: 'POST', url: '/api/community/report', body: {} },
];

let fetchSpy: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv('TURNSTILE_SECRET', 's');
  fetchSpy = vi.fn();
  vi.stubGlobal('fetch', fetchSpy);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('human gate', () => {
  it.each(GATED)('refuses $url with 403 before any upstream call when there is no pass', async (request) => {
    const reply = await call(request);
    expect(reply.status).toBe(403);
    expect(reply.body).toEqual({ error: 'Please reload the page and complete the human check.' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('lets a request with a valid pass through to the route', async () => {
    const cookie = passCookie().split(';')[0];
    const reply = await call({ url: '/api/location/search?q=x', headers: { cookie } });
    expect(reply.status).not.toBe(403);
  });

  it('reports whether the visitor already has a pass', async () => {
    expect((await call({ url: '/api/session/status' })).body).toEqual({ human: false });
    const cookie = passCookie().split(';')[0];
    expect((await call({ url: '/api/session/status', headers: { cookie } })).body).toEqual({ human: true });
  });

  it('swaps a solved token for a pass cookie, and refuses a failed one', async () => {
    fetchSpy.mockResolvedValue({ json: async () => ({ success: true, action: GATE_ACTION }) });
    const ok = await call({ method: 'POST', url: '/api/session/verify', body: { token: 'good' } });
    expect(ok.status).toBe(200);
    expect(ok.headers['set-cookie']).toMatch(/^verdair_human=\d+\.[\w-]+; .*HttpOnly; Secure; SameSite=Strict$/);

    fetchSpy.mockResolvedValue({ json: async () => ({ success: false }) });
    const bad = await call({ method: 'POST', url: '/api/session/verify', body: { token: 'bad' } });
    expect(bad.status).toBe(403);
    expect(bad.headers['set-cookie']).toBeUndefined();
  });
});

it('limits how often one visitor may try the check', async () => {
  fetchSpy.mockResolvedValue({ json: async () => ({ success: false }) });
  const statuses: number[] = [];
  for (let i = 0; i < 21; i++)
    statuses.push(
      (await call({ method: 'POST', url: '/api/session/verify', body: { token: 't' }, ip: '198.51.100.7' })).status,
    );
  expect(statuses.at(-1)).toBe(429);
});

describe('domain lock on a deployment', () => {
  beforeEach(() => vi.stubEnv('VERCEL', '1'));

  it.each(['verdair-app.vercel.app', 'evil.example', ''])('refuses requests for host %j', async (host) => {
    const reply = await call({ url: '/api/session/status', headers: { host } });
    expect(reply.status).toBe(403);
    expect(reply.body).toEqual({ error: 'Verdair only answers on verdair.bibek.co.in.' });
  });

  it('answers on verdair.bibek.co.in', async () => {
    const reply = await call({ url: '/api/session/status', headers: { host: 'verdair.bibek.co.in' } });
    expect(reply.status).toBe(200);
  });

  it('refuses every gated route on a deployment that has no Turnstile key', async () => {
    vi.stubEnv('TURNSTILE_SECRET', '');
    const reply = await call({ url: '/api/location/search?q=delhi', headers: { host: 'verdair.bibek.co.in' } });
    expect(reply.status).toBe(403);
  });
});
