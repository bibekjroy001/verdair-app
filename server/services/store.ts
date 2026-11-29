import { z } from 'zod';
import { config } from '../platform/config.ts';

export const isPersistent = (): boolean => Boolean(config.redisUrl && config.redisToken);

type RedisCommand = (string | number)[];

const STORE_TIMEOUT_MS = 4000;
/** The Redis service answers with one {result} or {error} object for each command. */
const PipelineSchema = z.array(z.object({ result: z.unknown().optional(), error: z.string().optional() }));

/** Sends several Redis commands in one request. */
async function pipeline(commands: RedisCommand[]): Promise<z.infer<typeof PipelineSchema>> {
  const response = await fetch(`${config.redisUrl}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.redisToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`store ${response.status}`);
  const parsed = PipelineSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error('store returned malformed data');
  return parsed.data;
}

/** Reports are kept a little longer than the 24 hours they are shown for. */
const TTL_SECONDS = 25 * 60 * 60;
const MS_PER_SECOND = 1000;
const MAX_PER_CELL = 200;
const MAX_CELLS = 2000;
const MAX_COUNTERS = 5000;

// Used when no database is connected, so the app still works. Each server instance has its own copy.
const memory = new Map<string, { time: number; member: string }[]>();
const counters = new Map<string, { count: number; resetAt: number }>();

/** Forgets cells whose reports have all expired. If still too many cells remain, it drops the oldest ones. */
function pruneCells(now: number): void {
  const cutoff = now - TTL_SECONDS * MS_PER_SECOND;
  for (const [key, rows] of memory) if (rows.every((row) => row.time < cutoff)) memory.delete(key);
  for (const key of memory.keys()) {
    if (memory.size <= MAX_CELLS) return;
    memory.delete(key);
  }
}

/** Adds a report to a cell, scored by its time. Each cell keeps only its newest MAX_PER_CELL reports. */
export async function addToCell(key: string, time: number, member: string): Promise<void> {
  if (isPersistent()) {
    await pipeline([
      ['ZADD', key, time, member],
      ['ZREMRANGEBYRANK', key, 0, -(MAX_PER_CELL + 1)],
      ['EXPIRE', key, TTL_SECONDS],
    ]);
    return;
  }
  if (memory.size > MAX_CELLS) pruneCells(Date.now());
  memory.set(key, [...(memory.get(key) ?? []), { time, member }].slice(-MAX_PER_CELL));
}

const isString = (value: unknown): value is string => typeof value === 'string';

/** All reports in the given cells that were made at or after `since` (a time in ms). */
export async function readCells(keys: string[], since: number): Promise<string[]> {
  if (isPersistent()) {
    const replies = await pipeline(keys.map((key) => ['ZRANGEBYSCORE', key, since, '+inf']));
    return replies.flatMap((reply) => (Array.isArray(reply.result) ? reply.result.filter(isString) : []));
  }
  return keys.flatMap((key) => (memory.get(key) ?? []).filter((row) => row.time >= since).map((row) => row.member));
}

/** For tests: forget the cells and counters in memory, so one test cannot see another test's data. */
export function resetForTests(): void {
  memory.clear();
  counters.clear();
  nextFreeAt.clear();
}

/** How a queue hands out turns: one call every `intervalMs`, after `burst` calls that may go at once. */
export interface QueueRule {
  intervalMs: number;
  burst: number;
  maxWaitMs: number;
}

/** When the queue next has a free turn, per key. Used when no database is connected, and as the fallback. */
const nextFreeAt = new Map<string, number>();

const toleranceOf = ({ intervalMs, burst }: QueueRule): number => intervalMs * (burst - 1);

/** Gives the caller the next turn in the queue. Returns how long to wait, or null if the wait would be over `maxWaitMs`. */
export function memoryReserveTurn(key: string, rule: QueueRule): number | null {
  const now = Date.now();
  const turnTime = Math.max(nextFreeAt.get(key) ?? 0, now);
  const waitMs = Math.max(0, turnTime - toleranceOf(rule) - now);
  if (waitMs > rule.maxWaitMs) return null;
  nextFreeAt.set(key, turnTime + rule.intervalMs);
  return waitMs;
}

/** The same turn-taking as memoryReserveTurn, run inside Redis in one step so every server instance shares one queue. */
const RESERVE_TURN_SCRIPT = `
local now, interval, tolerance, maxWait = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4])
local turnTime = math.max(tonumber(redis.call('GET', KEYS[1]) or '0'), now)
local wait = math.max(0, turnTime - tolerance - now)
if wait > maxWait then return -1 end
redis.call('SET', KEYS[1], turnTime + interval, 'PX', turnTime + interval - now)
return wait`;

/** Like memoryReserveTurn, but shared across all server instances. Throws if the store gives no usable answer. */
export async function reserveTurn(key: string, rule: QueueRule): Promise<number | null> {
  if (!isPersistent()) return memoryReserveTurn(key, rule);
  const [reply] = await pipeline([
    ['EVAL', RESERVE_TURN_SCRIPT, 1, key, Date.now(), rule.intervalMs, toleranceOf(rule), rule.maxWaitMs],
  ]);
  if (typeof reply?.result !== 'number') throw new Error(reply?.error ?? 'store returned no queue turn');
  return reply.result < 0 ? null : reply.result;
}

/** A counter kept in this server's memory. It is also the fallback when the shared store cannot be reached. */
export function memoryOverLimit(key: string, limit: number, windowSec: number): boolean {
  const now = Date.now();
  if (counters.size > MAX_COUNTERS) {
    for (const [counterKey, counter] of counters) if (counter.resetAt < now) counters.delete(counterKey);
    if (counters.size > MAX_COUNTERS) counters.clear();
  }
  const current = counters.get(key);
  const isNewWindow = !current || current.resetAt < now;
  const next = isNewWindow
    ? { count: 1, resetAt: now + windowSec * MS_PER_SECOND }
    : { count: current.count + 1, resetAt: current.resetAt };
  counters.set(key, next);
  return next.count > limit;
}

/** Counts one hit and says whether the caller is now over the limit. */
export async function overLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  if (!isPersistent()) return memoryOverLimit(key, limit, windowSec);
  const replies = await pipeline([
    ['INCR', key],
    ['EXPIRE', key, windowSec, 'NX'],
  ]);
  return Number(replies[0]?.result ?? 0) > limit;
}
