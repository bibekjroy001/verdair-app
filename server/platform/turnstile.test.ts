import type { IncomingMessage } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { turnstileEnabled, turnstileRejects } from './turnstile.ts';

const request = (token?: string) => ({ headers: token ? { 'x-turnstile-token': token } : {} }) as IncomingMessage;
const answer = (success: boolean) => vi.fn().mockResolvedValue({ json: async () => ({ success }) });

afterEach(() => vi.unstubAllGlobals());

describe('turnstileRejects', () => {
  it('is off and lets everything through without a secret', async () => {
    expect(turnstileEnabled()).toBe(false);
    expect(await turnstileRejects(request())).toBe(false);
  });

  describe('with a secret', () => {
    it('rejects a missing or oversized token without calling Cloudflare', async () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      expect(turnstileEnabled()).toBe(true);
      expect(await turnstileRejects(request())).toBe(true);
      expect(await turnstileRejects(request('x'.repeat(3000)))).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('accepts a token Cloudflare confirms and rejects one it does not', async () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      vi.stubGlobal('fetch', answer(true));
      expect(await turnstileRejects(request('good'))).toBe(false);
      vi.stubGlobal('fetch', answer(false));
      expect(await turnstileRejects(request('bad'))).toBe(true);
    });

    it('blocks when the lookup itself fails', async () => {
      vi.stubEnv('TURNSTILE_SECRET', 's');
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
      expect(await turnstileRejects(request('t'))).toBe(true);
    });
  });
});
