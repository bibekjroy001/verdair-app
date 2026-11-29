import { afterEach, describe, expect, it, vi } from 'vitest';

/** The loader keeps its promise at module level, so each test gets a fresh copy of the module. */
const freshModule = async () => {
  vi.resetModules();
  return import('./turnstile.ts');
};
const lastScript = () => document.head.querySelector<HTMLScriptElement>('script[src*="turnstile"]:last-of-type');

afterEach(() => {
  document.head.querySelectorAll('script').forEach((script) => script.remove());
  Reflect.deleteProperty(window, 'turnstile');
  vi.unstubAllEnvs();
});

describe('turnstile loader', () => {
  it('reads the site key from the build, or empty when it is not set', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITEKEY', 'abc');
    expect((await freshModule()).turnstileSiteKey()).toBe('abc');
    vi.stubEnv('VITE_TURNSTILE_SITEKEY', undefined as unknown as string);
    expect((await freshModule()).turnstileSiteKey()).toBe('');
  });

  it("adds Cloudflare's explicit-render script once and resolves to its API", async () => {
    const { loadTurnstile } = await freshModule();
    const first = loadTurnstile();
    const second = loadTurnstile();
    expect(document.head.querySelectorAll('script').length).toBe(1);
    expect(lastScript()?.src).toBe('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
    const api = { render: vi.fn(), remove: vi.fn() };
    window.turnstile = api;
    lastScript()?.onload?.(new Event('load'));
    expect(await first).toBe(api);
    expect(await second).toBe(api);
  });

  it('resolves to null when the script fails, and tries again on the next call', async () => {
    const { loadTurnstile } = await freshModule();
    const failed = loadTurnstile();
    lastScript()?.onerror?.(new Event('error'));
    expect(await failed).toBeNull();
    void loadTurnstile();
    expect(document.head.querySelectorAll('script').length).toBe(2);
  });
});
