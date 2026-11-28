import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface Reply {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

interface Call {
  method?: string;
  url: string;
  body?: unknown;
  rawBody?: string;
  ip?: string;
}

export function fakeRequest({ method = 'GET', url, body, rawBody, ip = '203.0.113.1' }: Call): IncomingMessage {
  const payload = rawBody ?? (body === undefined ? '' : JSON.stringify(body));
  const req = Readable.from(payload ? [payload] : []) as unknown as IncomingMessage;
  req.method = method;
  req.url = url;
  req.headers = { 'x-vercel-forwarded-for': ip };
  Object.defineProperty(req, 'socket', { value: { remoteAddress: ip } });
  return req;
}

export function fakeResponse(): { res: ServerResponse; reply: Promise<Reply> } {
  let resolve!: (r: Reply) => void;
  const reply = new Promise<Reply>((r) => (resolve = r));
  const sent = { status: 0, headers: {} as Record<string, string> };
  const preset: Record<string, string> = {};
  const res = {
    headersSent: false,
    setHeader(name: string, value: string) {
      preset[name.toLowerCase()] = value;
    },
    writeHead(status: number, headers: Record<string, string> = {}) {
      sent.status = status;
      sent.headers = { ...preset, ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])) };
      return res;
    },
    end(text?: string) {
      resolve({ ...sent, body: text ? JSON.parse(text) : null });
    },
  } as unknown as ServerResponse;
  return { res, reply };
}

export const openMeteoFixture = {
  air: { current: { pm2_5: 80, pm10: 120, nitrogen_dioxide: 30, carbon_monoxide: 600, dust: 5 } },
  weather: {
    current: { time: '2026-11-28T12:00', temperature_2m: 22, apparent_temperature: 23, relative_humidity_2m: 40, wind_speed_10m: 8, precipitation: 0, weather_code: 1, visibility: 10000 },
    hourly: {
      boundary_layer_height: Array.from({ length: 48 }, (_, i) => (i % 24 >= 10 && i % 24 <= 16 ? 1500 : 200)),
      apparent_temperature: Array.from({ length: 48 }, () => 22),
      visibility: Array.from({ length: 48 }, () => 10000),
      weather_code: Array.from({ length: 48 }, () => 1),
    },
    utc_offset_seconds: 0,
  },
};

/** Replaces global fetch with a router: the first matching URL fragment wins. */
export function stubFetch(routes: [string, unknown, number?][]): string[] {
  const calls: string[] = [];
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0]) => {
    const url = String(input);
    calls.push(url);
    const hit = routes.find(([fragment]) => url.includes(fragment));
    if (!hit) return new Response('{}', { status: 404 });
    return new Response(JSON.stringify(hit[1]), { status: hit[2] ?? 200 });
  }) as typeof fetch;
  return calls;
}
