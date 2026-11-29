import type { IncomingMessage } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasHumanPass, passCookie, PASS_SECONDS } from './humanPass.ts';

const NOW = Date.UTC(2026, 10, 29, 12);
const withCookie = (cookie?: string) => ({ headers: cookie ? { cookie } : {} }) as IncomingMessage;
const cookieValue = (setCookie: string) => setCookie.split(';')[0];

afterEach(() => vi.unstubAllEnvs());

describe('human pass', () => {
  it('is open in local development without a key, and closed on a deployment without one', () => {
    expect(hasHumanPass(withCookie())).toBe(true);
    vi.stubEnv('VERCEL', '1');
    expect(hasHumanPass(withCookie())).toBe(false);
  });

  describe('with a key', () => {
    it('issues an HttpOnly, Secure, SameSite=Strict cookie scoped to /api for 12 hours', () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      const cookie = passCookie(NOW);
      for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api', `Max-Age=${PASS_SECONDS}`])
        expect(cookie).toContain(part);
    });

    it('accepts its own pass among other cookies until it expires', () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      const req = withCookie(`theme=1; ${cookieValue(passCookie(NOW))}`);
      expect(hasHumanPass(req, NOW)).toBe(true);
      expect(hasHumanPass(req, NOW + PASS_SECONDS * 1000)).toBe(false);
    });

    it('refuses a missing, tampered, forged or malformed pass', () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      const [expires, mac] = cookieValue(passCookie(NOW)).split('=')[1].split('.');
      const later = String(Number(expires) + 99999);
      for (const cookie of [
        undefined,
        `verdair_human=${later}.${mac}`,
        `verdair_human=${expires}.forged`,
        'verdair_human=garbage',
        `verdair_human=abc.${mac}`,
      ])
        expect(hasHumanPass(withCookie(cookie), NOW), cookie).toBe(false);
    });

    it('stops accepting old passes when the secret changes', () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      const req = withCookie(cookieValue(passCookie(NOW)));
      vi.stubEnv('TURNSTILE_SECRET', 'rotated');
      expect(hasHumanPass(req, NOW)).toBe(false);
    });
  });
});
