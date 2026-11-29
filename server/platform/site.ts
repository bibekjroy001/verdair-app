import type { IncomingMessage } from 'node:http';

/** The only address the app may be used from. Previews and *.vercel.app copies get no API answers. */
export const ALLOWED_HOST = 'verdair.bibek.co.in';

/** True on any Vercel deployment. Local development and tests run without these locks. */
export const isDeployed = () => Boolean(process.env.VERCEL);

/** On a deployment, the request must name our own domain. The port is ignored. */
export function hostAllowed(req: IncomingMessage): boolean {
  if (!isDeployed()) return true;
  const host = String(req.headers.host ?? '')
    .split(':')[0]
    .toLowerCase();
  return host === ALLOWED_HOST;
}
