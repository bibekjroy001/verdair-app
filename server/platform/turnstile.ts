import type { IncomingMessage } from 'node:http';
import { errorMessage } from './errors.ts';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export const TOKEN_HEADER = 'x-turnstile-token';
const MAX_TOKEN_LENGTH = 2048;
const VERIFY_TIMEOUT_MS = 5000;

/** The check is on only when the secret key is set, so a deployment without keys keeps working. */
export const turnstileEnabled = () => Boolean(process.env.TURNSTILE_SECRET);

/** True when Cloudflare Turnstile is on and the request has no valid, unused token. A failed lookup also blocks. */
export async function turnstileRejects(req: IncomingMessage): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return false;
  const token = req.headers[TOKEN_HEADER];
  if (typeof token !== 'string' || !token || token.length > MAX_TOKEN_LENGTH) return true;
  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    const verdict = (await response.json()) as { success?: boolean };
    return verdict.success !== true;
  } catch (error) {
    console.warn('[turnstile] check failed:', errorMessage(error));
    return true;
  }
}
