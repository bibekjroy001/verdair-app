import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleRequest } from './app.ts';

/** Vercel runs each file in api/ at its own path. This puts the full path back on the request, so the shared router can match it. */
export const route = (path: string) => (req: IncomingMessage, res: ServerResponse) => {
  const query = req.url?.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  req.url = `${path}${query}`;
  return handleRequest(req, res);
};
