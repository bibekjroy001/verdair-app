import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Options = { callback: (token: string) => void; 'error-callback': () => void };

async function load(siteKey: string | null) {
  vi.resetModules();
  vi.stubEnv('VITE_TURNSTILE_SITEKEY', siteKey ?? ''); // never read a developer's real key from .env
  return import('./turnstile.ts');
}

/** Pretends the Cloudflare script finished loading and the widget answered with `outcome`. */
function answerWith(outcome: string | null) {
  const remove = vi.fn();
  window.turnstile = {
    render: (_slot, options) => {
      const { callback, 'error-callback': onError } = options as unknown as Options;
      queueMicrotask(() => (outcome ? callback(outcome) : onError()));
      return 'widget-1';
    },
    remove,
  };
  return remove;
}

beforeEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});
afterEach(() => {
  delete window.turnstile;
});

describe('humanHeaders', () => {
  it('sends nothing when no site key is set', async () => {
    const { humanHeaders } = await load(null);
    expect(await humanHeaders()).toEqual({});
    expect(document.head.querySelector('script')).toBeNull();
  });

  it('sends the token and cleans up the widget', async () => {
    const { humanHeaders } = await load('site-key');
    const remove = answerWith('token-1');
    const pending = humanHeaders();
    document.head.querySelector('script')?.onload?.(new Event('load'));
    expect(await pending).toEqual({ 'X-Turnstile-Token': 'token-1' });
    expect(remove).toHaveBeenCalledWith('widget-1');
    expect(document.body.children).toHaveLength(0);
  });

  it('sends nothing when the challenge fails or the script cannot load', async () => {
    const failed = await load('site-key');
    answerWith(null);
    const pending = failed.humanHeaders();
    document.head.querySelector('script')?.onload?.(new Event('load'));
    expect(await pending).toEqual({});

    const blocked = await load('site-key');
    const missing = blocked.humanHeaders();
    document.head.querySelectorAll('script')[1]?.onerror?.(new Event('error'));
    expect(await missing).toEqual({});
  });
});
