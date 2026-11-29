import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiQueueFullError, waitForAiTurn } from './aiGate.ts';

const LONG = 120_000;
const INTERVAL_MS = 3000; // 20 calls a minute

/** Starts a call and says whether it has finished yet. */
function track(promise: Promise<void>) {
  const state = { done: false };
  void promise.then(() => (state.done = true));
  return state;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const useUpBurst = async (provider: 'gemini' | 'claude' = 'gemini') => {
  for (let i = 0; i < 5; i++) await waitForAiTurn(provider, LONG);
};

describe('waitForAiTurn', () => {
  it('lets a burst of 5 calls through at once', async () => {
    await useUpBurst();
  });

  it('makes the 6th call wait one interval, and the 7th wait two', async () => {
    await useUpBurst();
    const sixth = track(waitForAiTurn('gemini', LONG));
    const seventh = track(waitForAiTurn('gemini', LONG));
    await vi.advanceTimersByTimeAsync(INTERVAL_MS - 1);
    expect(sixth.done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(sixth.done).toBe(true);
    expect(seventh.done).toBe(false);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);
    expect(seventh.done).toBe(true);
  });

  it('refuses a call that would wait longer than half its time limit, without using a turn', async () => {
    await useUpBurst();
    await expect(waitForAiTurn('gemini', 2000)).rejects.toBeInstanceOf(AiQueueFullError);
    const next = track(waitForAiTurn('gemini', LONG));
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);
    expect(next.done).toBe(true);
  });

  it('never waits longer than AI_QUEUE_MAX_WAIT_MS', async () => {
    vi.stubEnv('AI_QUEUE_MAX_WAIT_MS', '1000');
    await useUpBurst();
    await expect(waitForAiTurn('gemini', LONG)).rejects.toThrow('gemini queue is full');
  });

  it('keeps a separate queue for each provider', async () => {
    await useUpBurst('gemini');
    await expect(waitForAiTurn('gemini', 2000)).rejects.toBeInstanceOf(AiQueueFullError);
    await expect(waitForAiTurn('claude', 2000)).resolves.toBeUndefined();
  });

  it('serves the queue again after it has been quiet', async () => {
    await useUpBurst();
    await vi.advanceTimersByTimeAsync(5 * INTERVAL_MS);
    await useUpBurst();
  });

  it('reads AI_CALLS_PER_MINUTE, and ignores values that are not positive numbers', async () => {
    vi.stubEnv('AI_CALLS_PER_MINUTE', '60');
    await useUpBurst();
    const sixth = track(waitForAiTurn('gemini', LONG));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sixth.done).toBe(true);
    vi.stubEnv('AI_CALLS_PER_MINUTE', 'lots');
    await useUpBurst('claude');
    await expect(waitForAiTurn('claude', 2000)).rejects.toBeInstanceOf(AiQueueFullError);
  });
});

describe('waitForAiTurn with a shared store', () => {
  beforeEach(() => {
    vi.stubEnv('KV_REST_API_URL', 'https://store.test');
    vi.stubEnv('KV_REST_API_TOKEN', 'token');
  });

  const storeReplies = (reply: unknown) => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify([reply]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  it('asks the store for a turn and waits as long as it says', async () => {
    const fetchMock = storeReplies({ result: 1500 });
    const call = track(waitForAiTurn('claude', LONG));
    await vi.advanceTimersByTimeAsync(1499);
    expect(call.done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(call.done).toBe(true);
    const [, init] = fetchMock.mock.calls[0];
    const [command] = JSON.parse(String(init?.body));
    expect(command.slice(0, 1).concat(command.slice(2, 4))).toEqual(['EVAL', 1, 'rl:aiq:claude']);
    expect(command.slice(5)).toEqual([INTERVAL_MS, INTERVAL_MS * 4, 60_000]);
  });

  it('refuses the call when the store says the queue is too long', async () => {
    storeReplies({ result: -1 });
    await expect(waitForAiTurn('gemini', LONG)).rejects.toBeInstanceOf(AiQueueFullError);
  });

  it('falls back to the queue in memory when the store fails', async () => {
    storeReplies({ error: 'ERR boom' });
    await useUpBurst();
    expect(console.warn).toHaveBeenCalledWith('[ai-gate] store error:', 'ERR boom');
    await expect(waitForAiTurn('gemini', 2000)).rejects.toBeInstanceOf(AiQueueFullError);
  });
});
