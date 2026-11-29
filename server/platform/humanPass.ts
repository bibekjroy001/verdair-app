import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { isDeployed } from './site.ts';
import { turnstileEnabled } from './turnstile.ts';

/**
 * After one solved challenge the visitor gets a signed pass in an HttpOnly cookie, so the gate is not shown on every
 * call. The pass is the expiry time plus an HMAC of it; changing either part breaks the signature.
 */
const COOKIE_NAME = 'verdair_human';
export const PASS_SECONDS = 12 * 60 * 60;

/** A key of its own, derived from the Turnstile secret, so no extra environment variable is needed. */
const signingKey = () =>
  createHmac('sha256', process.env.TURNSTILE_SECRET ?? '')
    .update('verdair-human-pass')
    .digest();
const sign = (expires: string) => createHmac('sha256', signingKey()).update(expires).digest('base64url');

/** The Set-Cookie value for a fresh pass. Path=/api keeps it off page and asset requests. */
export function passCookie(now = Date.now()): string {
  const expires = String(Math.floor(now / 1000) + PASS_SECONDS);
  return `${COOKIE_NAME}=${expires}.${sign(expires)}; Max-Age=${PASS_SECONDS}; Path=/api; HttpOnly; Secure; SameSite=Strict`;
}

function readCookie(req: IncomingMessage): string {
  const pairs = String(req.headers.cookie ?? '').split(';');
  const match = pairs.map((pair) => pair.trim()).find((pair) => pair.startsWith(`${COOKIE_NAME}=`));
  return match ? match.slice(COOKIE_NAME.length + 1) : '';
}

function validPass(value: string, now: number): boolean {
  const [expires, mac] = value.split('.');
  if (!expires || !mac || !/^\d+$/.test(expires) || Number(expires) * 1000 <= now) return false;
  const expected = Buffer.from(sign(expires));
  const given = Buffer.from(mac);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Whether the request may reach the app's routes. Without a Turnstile key, local development is open but a
 * deployment refuses everything, so a missing key can never quietly switch the gate off in production.
 */
export function hasHumanPass(req: IncomingMessage, now = Date.now()): boolean {
  if (!turnstileEnabled()) return !isDeployed();
  return validPass(readCookie(req), now);
}
