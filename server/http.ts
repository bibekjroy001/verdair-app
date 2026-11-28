import { isIP } from 'node:net';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const MAX_BODY_BYTES = 600_000;

export class PayloadTooLarge extends Error {}

const BASE_HEADERS = { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' };

export function sendJson(res: ServerResponse, status: number, data: unknown, cacheSeconds = 0, retryAfterSeconds = 60): void {
  const cache = cacheSeconds > 0 && status === 200
    ? { 'Cache-Control': `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 2}` }
    : { 'Cache-Control': 'no-store' };
  const retry = status === 429 ? { 'Retry-After': String(retryAfterSeconds) } : {};
  res.writeHead(status, { ...BASE_HEADERS, ...cache, ...retry });
  res.end(JSON.stringify(data));
}

/** The app is same-origin, so cross-site preflights get no CORS headers and the browser refuses them. */
export function sendPreflight(res: ServerResponse): void {
  res.writeHead(204, { 'Cache-Control': 'no-store' });
  res.end();
}

/** Vercel may pre-parse the body while node:http does not, so accept both without reading the stream twice. */
export async function readObject(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (Number(req.headers['content-length'] ?? 0) > MAX_BODY_BYTES) throw new PayloadTooLarge();
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  let parsed: unknown = preParsed;
  if (preParsed === undefined) {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) throw new PayloadTooLarge();
    }
    parsed = raw ? JSON.parse(raw) : {};
  } else if (typeof preParsed === 'string') {
    if (preParsed.length > MAX_BODY_BYTES) throw new PayloadTooLarge();
    parsed = preParsed ? JSON.parse(preParsed) : {};
  }
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.split(',')[0].trim();

/** Only headers the platform sets itself: a caller-supplied X-Forwarded-For must never pick the rate-limit bucket. */
export function clientIp(req: IncomingMessage): string {
  const candidate = first(req.headers['x-vercel-forwarded-for']) ?? first(req.headers['x-real-ip']) ?? req.socket.remoteAddress ?? '';
  return isIP(candidate) ? candidate : '';
}

export interface RouteContext {
  req: IncomingMessage;
  res: ServerResponse;
  query: URLSearchParams;
  ip: string;
}

/** Reads a JSON object body, or answers 400 / 413 itself and returns null. */
export async function readBody(req: IncomingMessage, res: ServerResponse): Promise<Record<string, unknown> | null> {
  try {
    return await readObject(req);
  } catch (err) {
    if (err instanceof PayloadTooLarge) sendJson(res, 413, { error: 'That request is too large.' });
    else sendJson(res, 400, { error: 'Invalid JSON' });
    return null;
  }
}
