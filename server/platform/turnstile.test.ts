import { afterEach, describe, expect, it, vi } from 'vitest';
import { GATE_ACTION } from '../../shared/input/gate.ts';
import { tokenIsHuman, turnstileEnabled } from './turnstile.ts';

const reply = (data: object) => vi.fn().mockResolvedValue({ json: async () => data });
const solved = (extra: object = {}) =>
  reply({ success: true, action: GATE_ACTION, hostname: 'verdair.bibek.co.in', ...extra });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('tokenIsHuman', () => {
  it('says no without a secret, and never calls Cloudflare', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    expect(turnstileEnabled()).toBe(false);
    expect(await tokenIsHuman('t', '1.2.3.4')).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  describe('with a secret', () => {
    it.each([undefined, '', 42, 'x'.repeat(3000)])('refuses a bad token (%j) without calling Cloudflare', async (t) => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      expect(await tokenIsHuman(t, '1.2.3.4')).toBe(false);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('accepts a solved gate token and sends the secret and visitor IP', async () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      const fetchSpy = solved();
      vi.stubGlobal('fetch', fetchSpy);
      expect(await tokenIsHuman('good', '1.2.3.4')).toBe(true);
      const body = String((fetchSpy.mock.calls[0] as [string, RequestInit])[1].body);
      expect(body).toBe('secret=s&response=good&remoteip=1.2.3.4');
    });

    it('refuses a failed token', async () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      vi.stubGlobal('fetch', solved({ success: false }));
      expect(await tokenIsHuman('t', 'ip')).toBe(false);
    });

    it("locally accepts Cloudflare's test-key reply, which has no action or hostname", async () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      vi.stubGlobal('fetch', reply({ success: true }));
      expect(await tokenIsHuman('t', 'ip')).toBe(true);
    });

    it('on a deployment, refuses a token from another domain, another action or with neither', async () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      vi.stubEnv('VERCEL', '1');
      for (const wrong of [
        { hostname: 'evil.example' },
        { action: 'login' },
        { action: undefined, hostname: undefined },
      ]) {
        vi.stubGlobal('fetch', solved(wrong));
        expect(await tokenIsHuman('t', 'ip'), JSON.stringify(wrong)).toBe(false);
      }
      vi.stubGlobal('fetch', solved());
      expect(await tokenIsHuman('t', 'ip')).toBe(true);
    });

    it('says no when the lookup itself fails', async () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
      expect(await tokenIsHuman('t', 'ip')).toBe(false);
    });
  });
});
