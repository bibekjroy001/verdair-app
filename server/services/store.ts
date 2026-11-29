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
