import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';

export const MAX_BODY_BYTES = 600_000;
const DEFAULT_RETRY_AFTER_SECONDS = 60;

export class PayloadTooLarge extends Error {}

const BASE_HEADERS = { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' };

interface SendOptions {
  /** How long a shared cache may keep a successful reply. Zero means do not cache. */
  cacheSeconds?: number;
  /** What the Retry-After header tells a client that got a 429. */
  retryAfterSeconds?: number;
}

export function sendJson(res: ServerResponse, status: number, data: unknown, options: SendOptions = {}): void {
  const { cacheSeconds = 0, retryAfterSeconds = DEFAULT_RETRY_AFTER_SECONDS } = options;
  const cache =
    cacheSeconds > 0 && status === 200
      ? { 'Cache-Control': `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 2}` }
      : { 'Cache-Control': 'no-store' };
  const retry = status === 429 ? { 'Retry-After': String(retryAfterSeconds) } : {};
  res.writeHead(status, { ...BASE_HEADERS, ...cache, ...retry });
  res.end(JSON.stringify(data));
}

/** The app is served from one origin, so we send no CORS headers and the browser refuses cross-site requests. */
export function sendPreflight(res: ServerResponse): void {
  res.writeHead(204, { 'Cache-Control': 'no-store' });
  res.end();
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function checkSize(text: string): string {
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) throw new PayloadTooLarge();
  return text;
}

const parseJson = (text: string): unknown => (text ? JSON.parse(text) : {});

/** Collects raw bytes and decodes once at the end, so multi-byte characters split across chunks stay intact. */
async function readStream(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    const part = Buffer.from(chunk);
    bytes += part.length;
    if (bytes > MAX_BODY_BYTES) throw new PayloadTooLarge();
    chunks.push(part);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Vercel may already have parsed the body, while node:http has not. Both work, and the stream is read only once. */
async function readParsedBody(req: IncomingMessage): Promise<unknown> {
  const preParsed = 'body' in req ? req.body : undefined;
  if (preParsed === undefined) return parseJson(await readStream(req));
  if (typeof preParsed === 'string') return parseJson(checkSize(preParsed));
  return preParsed;
}

export async function readObject(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (Number(req.headers['content-length'] ?? 0) > MAX_BODY_BYTES) throw new PayloadTooLarge();
  const parsed = await readParsedBody(req);
  return isRecord(parsed) ? parsed : {};
}

/** A header can hold a list ("a, b"). We want only the first value. */
const firstHeaderValue = (header: string | string[] | undefined) =>
  (Array.isArray(header) ? header[0] : header)?.split(',')[0].trim();

/**
 * Uses only the hosting platform's own header, or else the socket address.
 * Callers can fake X-Forwarded-For and X-Real-IP, so those must never choose the rate-limit bucket.
 */
export function clientIp(req: IncomingMessage): string {
  const candidate = firstHeaderValue(req.headers['x-vercel-forwarded-for']) ?? req.socket.remoteAddress ?? '';
  return isIP(candidate) ? candidate : '';
}

export interface RouteContext {
  req: IncomingMessage;
  res: ServerResponse;
  query: URLSearchParams;
  ip: string;
}

const JSON_TYPE = /^application\/json\s*(;|$)/i;

/** Reads a JSON object body. If it cannot, it sends the 415, 400 or 413 reply itself and returns null. */
export async function readBody(req: IncomingMessage, res: ServerResponse): Promise<Record<string, unknown> | null> {
  if (!JSON_TYPE.test(req.headers['content-type'] ?? '')) {
    sendJson(res, 415, { error: 'Send JSON.' });
    return null;
  }
  try {
    return await readObject(req);
  } catch (err) {
    if (err instanceof PayloadTooLarge) sendJson(res, 413, { error: 'That request is too large.' });
    else sendJson(res, 400, { error: 'Invalid JSON' });
    return null;
  }
}
