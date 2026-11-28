const URL_ = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

export const isPersistent = (): boolean => Boolean(URL_ && TOKEN);

type Cmd = (string | number)[];

async function pipeline(cmds: Cmd[]): Promise<{ result?: unknown; error?: string }[]> {
  const res = await fetch(`${URL_}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`store ${res.status}`);
  return (await res.json()) as { result?: unknown; error?: string }[];
}

const TTL_SECONDS = 25 * 60 * 60;
const MAX_PER_CELL = 200;
const MAX_COUNTERS = 5000;

// In-memory fallback so the app still works (per server instance) when no database is connected.
const memory = new Map<string, { ts: number; member: string }[]>();
const counters = new Map<string, { n: number; resetAt: number }>();

export async function addToCell(key: string, ts: number, member: string): Promise<void> {
  if (isPersistent()) {
    await pipeline([['ZADD', key, ts, member], ['ZREMRANGEBYRANK', key, 0, -(MAX_PER_CELL + 1)], ['EXPIRE', key, TTL_SECONDS]]);
    return;
  }
  memory.set(key, [...(memory.get(key) ?? []), { ts, member }].slice(-MAX_PER_CELL));
}

export async function readCells(keys: string[], since: number): Promise<string[]> {
  if (isPersistent()) {
    const out = await pipeline(keys.map((k) => ['ZRANGEBYSCORE', k, since, '+inf']));
    return out.flatMap((r) => (Array.isArray(r.result) ? (r.result as string[]) : []));
  }
  return keys.flatMap((k) => (memory.get(k) ?? []).filter((e) => e.ts >= since).map((e) => e.member));
}

/** Per-instance counter. Also the safety net when the shared store is unreachable. */
export function memoryOverLimit(key: string, limit: number, windowSec: number): boolean {
  const now = Date.now();
  if (counters.size > MAX_COUNTERS) {
    for (const [k, c] of counters) if (c.resetAt < now) counters.delete(k);
    if (counters.size > MAX_COUNTERS) counters.clear();
  }
  const c = counters.get(key);
  const next = !c || c.resetAt < now ? { n: 1, resetAt: now + windowSec * 1000 } : { n: c.n + 1, resetAt: c.resetAt };
  counters.set(key, next);
  return next.n > limit;
}

/** Counts a hit and reports whether the caller is now over the limit. */
export async function overLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  if (!isPersistent()) return memoryOverLimit(key, limit, windowSec);
  const out = await pipeline([['INCR', key], ['EXPIRE', key, windowSec, 'NX']]);
  return Number(out[0]?.result ?? 0) > limit;
}