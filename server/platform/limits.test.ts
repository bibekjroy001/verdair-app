import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  hashIp,
  dailyAiBudgetSpent,
  insightAllowed,
  rateLimitKey,
  tooManyRequests,
  upstreamBudgetSpent,
} from './limits.ts';
import * as store from '../services/store.ts';

vi.mock('../services/store.ts', async (orig) => ({ ...(await orig<typeof store>()), overLimit: vi.fn() }));

const overLimit = vi.mocked(store.overLimit);

// vite.config.ts sets mockReset and restoreMocks, so overLimit starts every test with no implementation and no calls.
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('limits backed by the shared store', () => {
  it('uses a per-kind key, limit and window, with the IP hashed', async () => {
    overLimit.mockResolvedValue(false);
    await tooManyRequests('report', '203.0.113.5');
    const [key, max, windowSec] = overLimit.mock.calls[0];
    expect(key).toMatch(/^rl:report:[0-9a-f]{16}$/);
    expect(key).not.toContain('203.0.113.5');
    expect([max, windowSec]).toEqual([3, 3600]);
  });

  it('reports over-limit from the store', async () => {
    overLimit.mockResolvedValue(true);
    expect(await tooManyRequests('ai', '203.0.113.5')).toBe(true);
    expect(await dailyAiBudgetSpent()).toBe(true);
    expect(await upstreamBudgetSpent()).toBe(true);
  });

  it('allows insight only when neither the visitor nor the day is over', async () => {
    overLimit.mockResolvedValue(false);
    expect(await insightAllowed('203.0.113.5')).toBe(true);
    overLimit.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect(await insightAllowed('203.0.113.5')).toBe(false);
    overLimit.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    expect(await insightAllowed('203.0.113.5')).toBe(false);
  });
});

describe('when the shared store fails', () => {
  it('falls back to an in-memory counter that still enforces the limit', async () => {
    overLimit.mockRejectedValue(new Error('down'));
    const results: boolean[] = [];
    for (let i = 0; i < 4; i++) results.push(await tooManyRequests('report', '198.51.100.77'));
    expect(results).toEqual([false, false, false, true]);
    expect(console.warn).toHaveBeenCalledWith('[limits] store error:', 'down');
  });

  it('logs non-Error failures too', async () => {
    overLimit.mockRejectedValue('nope');
    expect(await upstreamBudgetSpent()).toBe(false);
    expect(console.warn).toHaveBeenCalledWith('[limits] store error:', 'nope');
  });
});

describe('rate-limit buckets', () => {
  it.each([
    ['203.0.113.5', '203.0.113.5'],
    ['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2::/64'],
    ['2001:db8:1:2::1', '2001:db8:1:2::/64'],
    ['2001:DB8:1:2:0:0:0:9', '2001:db8:1:2::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
    ['fe80::1%eth0', 'fe80:0:0:0::/64'],
    ['::ffff:203.0.113.5', '203.0.113.5'],
    ['::ffff:cb00:7105', '203.0.113.5'],
    ['', ''],
  ])('buckets %s as %s', (ip, bucket) => {
    expect(rateLimitKey(ip)).toBe(bucket);
  });

  it('gives every address in one IPv6 /64 the same bucket, so rotating addresses does not reset the limit', async () => {
    overLimit.mockResolvedValue(false);
    await tooManyRequests('ai', '2001:db8:aaaa:1::1');
    await tooManyRequests('ai', '2001:db8:aaaa:1:ffff:ffff:ffff:ffff');
    await tooManyRequests('ai', '2001:db8:aaaa:2::1');
    const [first, second, other] = overLimit.mock.calls.map(([key]) => key);
    expect(first).toBe(second);
    expect(other).not.toBe(first);
  });

  it('shares one bucket between an IPv4 address and its IPv4-mapped IPv6 form', () => {
    expect(hashIp('::ffff:198.51.100.7')).toBe(hashIp('198.51.100.7'));
  });

  it('still enforces the limit when a caller rotates through addresses of its /64', async () => {
    overLimit.mockRejectedValue(new Error('down'));
    const results: boolean[] = [];
    for (let i = 0; i < 4; i++) results.push(await tooManyRequests('report', `2001:db8:feed:1::${i + 1}`));
    expect(results).toEqual([false, false, false, true]);
  });
});

describe('IP hash salt warning', () => {
  const freshAnonymise = async () => {
    vi.resetModules();
    return (await import('./limits.ts')).hashIp;
  };

  afterEach(() => vi.unstubAllEnvs());

  it('warns once on a deployment without IP_HASH_SALT', async () => {
    vi.stubEnv('IP_HASH_SALT', '');
    vi.stubEnv('VERCEL', '1');
    const hash = await freshAnonymise();
    hash('203.0.113.5');
    hash('203.0.113.6');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.warn).mock.calls[0][0]).toContain('IP_HASH_SALT');
  });

  it('warns in production mode too', async () => {
    vi.stubEnv('IP_HASH_SALT', '');
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('NODE_ENV', 'production');
    (await freshAnonymise())('203.0.113.5');
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it('stays silent locally and in tests, and keeps hashing with an empty salt', async () => {
    vi.stubEnv('IP_HASH_SALT', '');
    vi.stubEnv('VERCEL', '');
    const hash = await freshAnonymise();
    expect(hash('203.0.113.5')).toMatch(/^[0-9a-f]{16}$/);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('stays silent when a salt is set, and the salt changes the hash', async () => {
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('IP_HASH_SALT', '');
    vi.stubEnv('NODE_ENV', 'test');
    const unsalted = (await freshAnonymise())('203.0.113.5');
    vi.mocked(console.warn).mockClear();
    vi.stubEnv('IP_HASH_SALT', 'a-long-random-value');
    const salted = (await freshAnonymise())('203.0.113.5');
    expect(console.warn).not.toHaveBeenCalled();
    expect(salted).not.toBe(unsalted);
  });
});
