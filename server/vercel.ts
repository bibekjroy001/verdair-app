import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleRequest } from './app.ts';

/** Vercel mounts each api/ file at its own path; restore the canonical path so the shared router matches it. */
export const route = (path: string) => (req: IncomingMessage, res: ServerResponse) => {
  const query = req.url?.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  req.url = `${path}${query}`;
  return handleRequest(req, res);
};