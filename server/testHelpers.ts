import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { vi } from 'vitest';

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
  /** Request headers to add or replace. A POST sends application/json unless this says otherwise. */
  headers?: Record<string, string>;
}

/** A request that looks like one from a real client, for calling the server code without a network. */
export function fakeRequest({
  method = 'GET',
  url,
  body,
  rawBody,
  ip = '203.0.113.1',
  headers = {},
}: Call): IncomingMessage {
  const payload = rawBody ?? (body === undefined ? '' : JSON.stringify(body));
  const req = Readable.from(payload ? [payload] : []) as unknown as IncomingMessage;
  req.method = method;
  req.url = url;
  req.headers = {
    'x-vercel-forwarded-for': ip,
    ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
    ...headers,
  };
  Object.defineProperty(req, 'socket', { value: { remoteAddress: ip } });
  return req;
}

/** A response that records what was sent. `reply` resolves once the server calls end(). */
export function fakeResponse(): { res: ServerResponse; reply: Promise<Reply> } {
  let resolve!: (reply: Reply) => void;
  const reply = new Promise<Reply>((resolveReply) => (resolve = resolveReply));
  const sent = { status: 0, headers: {} as Record<string, string> };
  const preset: Record<string, string> = {};
  const res = {
    headersSent: false,
    setHeader(name: string, value: string) {
      preset[name.toLowerCase()] = value;
    },
    writeHead(status: number, headers: Record<string, string> = {}) {
      sent.status = status;
      sent.headers = {
        ...preset,
        ...Object.fromEntries(Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value])),
      };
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
    current: {
      time: '2026-11-28T08:00',
      temperature_2m: 22,
      apparent_temperature: 23,
      relative_humidity_2m: 40,
      wind_speed_10m: 8,
      precipitation: 0,
      weather_code: 1,
      visibility: 10000,
    },
    hourly: {
      time: Array.from(
        { length: 48 },
        (_, i) => `2026-11-${28 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`,
      ),
      boundary_layer_height: Array.from({ length: 48 }, (_, i) => (i % 24 >= 10 && i % 24 <= 16 ? 1500 : 200)),
      apparent_temperature: Array.from({ length: 48 }, () => 22),
      visibility: Array.from({ length: 48 }, () => 10000),
      weather_code: Array.from({ length: 48 }, () => 1),
    },
    utc_offset_seconds: 0,
  },
};

/**
 * Replaces the global fetch with a small router. The first route whose text is found in the URL wins.
 * testSetup.ts puts the real fetch back after each test.
 */
export function stubFetch(routes: [string, unknown, number?][]): string[] {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: Parameters<typeof fetch>[0]) => {
    const url = String(input);
    calls.push(url);
    const hit = routes.find(([fragment]) => url.includes(fragment));
    if (!hit) return new Response('{}', { status: 404 });
    return new Response(JSON.stringify(hit[1]), { status: hit[2] ?? 200 });
  });
  return calls;
}
