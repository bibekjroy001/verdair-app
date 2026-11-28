import type { IncomingMessage, ServerResponse } from 'node:http';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function sendJson(res: ServerResponse, status: number, data: unknown, cacheSeconds = 0): void {
  const cache = cacheSeconds > 0 && status === 200 ? { 'Cache-Control': `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 2}` } : {};
  res.writeHead(status, { 'Content-Type': 'application/json', ...CORS, ...cache });
  res.end(JSON.stringify(data));
}

export function sendPreflight(res: ServerResponse): void {
  res.writeHead(204, CORS);
  res.end();
}

/** Vercel may pre-parse the body while node:http does not, so accept both without reading the stream twice. */
export async function readObject(req: IncomingMessage): Promise<Record<string, unknown>> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  let parsed: unknown = preParsed;
  if (preParsed === undefined) {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    parsed = raw ? JSON.parse(raw) : {};
  } else if (typeof preParsed === 'string') {
    parsed = preParsed ? JSON.parse(preParsed) : {};
  }
  return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
}

export function clientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return raw?.split(',')[0].trim() || req.socket.remoteAddress || '';
}