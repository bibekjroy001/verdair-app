import { createHash } from 'node:crypto';
import { overLimit } from './store.ts';

/** Generous per-visitor limits so reviewers and testers on a shared network are not blocked, while scripts cannot run up costs. */
const PER_IP = {
  ai: { max: 60, windowSec: 60 },
  weather: { max: 120, windowSec: 60 },
  search: { max: 120, windowSec: 60 },
  insight: { max: 30, windowSec: 60 },
} as const;

const DAILY_AI_CAP = 5000;
const DAILY_INSIGHT_CAP = 4000;
const DAY_SECONDS = 25 * 60 * 60;

export type LimitKind = keyof typeof PER_IP;

const anonymise = (ip: string) => createHash('sha256').update(ip || 'unknown').digest('hex').slice(0, 16);

/** Fails open: if the limiter store is down, real visitors are never blocked. */
async function safeOver(key: string, max: number, windowSec: number): Promise<boolean> {
  try {
    return await overLimit(key, max, windowSec);
  } catch (err) {
    console.warn('[limits] store error:', err instanceof Error ? err.message : err);
    return false;
  }
}

export function tooManyRequests(kind: LimitKind, ip: string): Promise<boolean> {
  const { max, windowSec } = PER_IP[kind];
  return safeOver(`rl:${kind}:${anonymise(ip)}`, max, windowSec);
}

export function dailyAiBudgetSpent(): Promise<boolean> {
  return safeOver(`rl:ai:day:${new Date().toISOString().slice(0, 10)}`, DAILY_AI_CAP, DAY_SECONDS);
}
export async function insightAllowed(ip: string): Promise<boolean> {
  const [perIp, perDay] = await Promise.all([
    tooManyRequests('insight', ip),
    safeOver(`rl:insight:day:${new Date().toISOString().slice(0, 10)}`, DAILY_INSIGHT_CAP, DAY_SECONDS),
  ]);
  return !perIp && !perDay;
}
