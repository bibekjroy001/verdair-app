import { errorMessage } from './errors.ts';
import { ALLOWED_HOST, isDeployed } from './site.ts';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_TOKEN_LENGTH = 2048;
const VERIFY_TIMEOUT_MS = 5000;
/** The widget on the entry gate sends this action, so a token made for any other purpose is refused. */
export const GATE_ACTION = 'gate';

export const turnstileEnabled = () => Boolean(process.env.TURNSTILE_SECRET);

interface SiteVerifyReply {
  success?: boolean;
  hostname?: string;
  action?: string;
}

/**
 * On a deployment the token must come from our gate widget, solved on our own domain. Locally, Cloudflare's test keys
 * return neither field, so only success is checked there.
 */
const solvedHere = (reply: SiteVerifyReply) =>
  reply.success === true && (!isDeployed() || (reply.action === GATE_ACTION && reply.hostname === ALLOWED_HOST));

/** Asks Cloudflare whether a person solved this single-use token. A missing key, bad token or failed lookup is a no. */
export async function tokenIsHuman(token: unknown, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret || typeof token !== 'string' || !token || token.length > MAX_TOKEN_LENGTH) return false;
  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    return solvedHere((await response.json()) as SiteVerifyReply);
  } catch (error) {
    console.warn('[turnstile] check failed:', errorMessage(error));
    return false;
  }
}
