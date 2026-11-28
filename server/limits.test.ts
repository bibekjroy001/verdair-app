import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dailyAiBudgetSpent, insightAllowed, tooManyRequests, upstreamBudgetSpent } from './limits.ts';
import * as store from './store.ts';

vi.mock('./store.ts', async (orig) => ({ ...(await orig<typeof store>()), overLimit: vi.fn() }));

const overLimit = vi.mocked(store.overLimit);

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => vi.clearAllMocks());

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
