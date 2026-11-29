import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache, getCached, setCache } from './cache.ts';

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

  it('keeps an entry through its last millisecond and forgets it one millisecond later', () => {
    setCache('edge', 'v', 1000);
    vi.advanceTimersByTime(999);
    expect(getCached('edge')).toBe('v');
    vi.advanceTimersByTime(1);
    expect(getCached('edge')).toBe('v');
    vi.advanceTimersByTime(1);
    expect(getCached('edge')).toBeNull();
  });

  it('evicts the oldest entry once the cache holds more than 500 entries', () => {
    for (let i = 0; i < 502; i++) setCache(`e${i}`, i, 60_000);
    expect(getCached('e0')).toBeNull();
    expect(getCached('e1')).toBe(1);
    expect(getCached('e501')).toBe(501);
  });
});

describe('cache validation and reset', () => {
  const isNumber = (data: unknown): data is number => typeof data === 'number';

  it('treats a value that fails the guard as a miss', () => {
    setCache('typed', 'not a number', 1000);
    expect(getCached('typed', isNumber)).toBeNull();
    setCache('typed', 7, 1000);
    expect(getCached('typed', isNumber)).toBe(7);
  });

  it('forgets everything on clearCache', () => {
    setCache('gone', 1, 1000);
    clearCache();
    expect(getCached('gone')).toBeNull();
  });
});
