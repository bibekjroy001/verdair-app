import { memoryReserveTurn, reserveTurn } from '../services/store.ts';
import { config } from './config.ts';
import { errorMessage } from './errors.ts';

export type AiProvider = 'gemini' | 'claude';

/** Calls that may go at once after a quiet period, so a few visitors arriving together are not slowed down. */
const BURST = 5;
const MS_PER_MINUTE = 60_000;

/** Thrown when the queue is too long for the call to start in time, so the caller can fall back or say "busy". */
export class AiQueueFullError extends Error {
  constructor(provider: AiProvider) {
    super(`${provider} queue is full`);
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** If the shared store is down, the queue in this server's memory keeps the limit in force. */
async function reserve(key: string, rule: Parameters<typeof memoryReserveTurn>[1]): Promise<number | null> {
  try {
    return await reserveTurn(key, rule);
  } catch (error) {
    console.warn('[ai-gate] store error:', errorMessage(error));
    return memoryReserveTurn(key, rule);
  }
}

/**
 * Waits for this provider's next turn. Every call to Gemini or Claude goes through here, so the whole app stays
 * under AI_CALLS_PER_MINUTE per provider, however many visitors or server instances there are.
 * A call waits at most AI_QUEUE_MAX_WAIT_MS, and never more than half of `timeLimitMs`, so it still has time to finish.
 * A call that would wait longer is refused at once, and it does not take a turn.
 */
export async function waitForAiTurn(provider: AiProvider, timeLimitMs: number): Promise<void> {
  const rule = {
    intervalMs: Math.ceil(MS_PER_MINUTE / config.aiCallsPerMinute),
    burst: BURST,
    maxWaitMs: Math.floor(Math.min(config.aiQueueMaxWaitMs, Math.max(0, timeLimitMs) / 2)),
  };
  const waitMs = await reserve(`rl:aiq:${provider}`, rule);
  if (waitMs === null) throw new AiQueueFullError(provider);
  if (waitMs > 0) await sleep(waitMs);
}
