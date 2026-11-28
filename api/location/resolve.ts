import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleRequest } from '../../server/app.ts';

/**
 * Vercel mounts this file at /api/location/resolve. Normalise req.url so the
 * shared router always sees the canonical path, whatever the runtime sends.
 */
export default function handler(req: IncomingMessage, res: ServerResponse) {
  const qs = req.url?.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  req.url = `/api/location/resolve${qs}`;
  return handleRequest(req, res);
}
