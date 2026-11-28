import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCached, setCache } from './cache.ts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('cache', () => {
  it('returns null for unknown keys', () => {
    expect(getCached('nothing')).toBeNull();
  });

  it('returns stored data until the TTL passes, then forgets it', () => {
    setCache('k', { n: 1 }, 1000);
    expect(getCached('k')).toEqual({ n: 1 });
    vi.advanceTimersByTime(1001);
    expect(getCached('k')).toBeNull();
    expect(getCached('k')).toBeNull();
  });

  it('evicts the oldest entry once the cache holds more than 500 entries', () => {
    for (let i = 0; i < 502; i++) setCache(`e${i}`, i, 60_000);
    expect(getCached('e0')).toBeNull();
    expect(getCached('e1')).toBe(1);
    expect(getCached('e501')).toBe(501);
  });
});

