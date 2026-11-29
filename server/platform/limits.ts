import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { memoryOverLimit, overLimit } from '../services/store.ts';
import { config } from './config.ts';
import { errorMessage } from './errors.ts';

/** Limits per visitor. They are generous so people on a shared network are not blocked, but scripts cannot run up costs. */
const PER_IP = {
  ai: { max: 60, windowSec: 60 },
  weather: { max: 120, windowSec: 60 },
  search: { max: 120, windowSec: 60 },
  insight: { max: 30, windowSec: 60 },
  nearby: { max: 120, windowSec: 60 },
  report: { max: 3, windowSec: 3600 },
  session: { max: 20, windowSec: 60 },
} as const;

const DAILY_AI_CAP = 5000;
const DAILY_INSIGHT_CAP = 4000;
/** One hour longer than a day, so a counter that started late in the day still covers the whole day. */
const DAY_SECONDS = 25 * 60 * 60;
const HOUR_SECONDS = 3600;
/** Open-Meteo's free plan allows 5,000 calls an hour, and each place that is not cached costs two. */
const UPSTREAM_CALLS_PER_HOUR = 2000;

export type LimitKind = keyof typeof PER_IP;

const IPV6_VERSION = 6;
const IPV6_GROUP_COUNT = 8;
/** An IPv6 network is the first four groups (64 bits) of the address. */
const IPV6_NETWORK_GROUPS = 4;
const IPV4_MAPPED_GROUP = 0xffff;
const BYTE_MASK = 0xff;

/** Joins two bytes into one 16-bit group, written in hexadecimal. */
const toGroup = (high: string, low: string): string => ((Number(high) << 8) | Number(low)).toString(16);

/** Expands "::" and a dotted IPv4 ending into the eight 16-bit groups of an IPv6 address. */
function ipv6Groups(ip: string): number[] {
  const ipv4Ending = ip.match(/^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  const text = ipv4Ending
    ? `${ipv4Ending[1]}${toGroup(ipv4Ending[2], ipv4Ending[3])}:${toGroup(ipv4Ending[4], ipv4Ending[5])}`
    : ip;
  const [head, tail] = text.split('::');
  const before = head ? head.split(':') : [];
  const after = tail ? tail.split(':') : [];
  const missing = text.includes('::') ? IPV6_GROUP_COUNT - before.length - after.length : 0;
  return [...before, ...Array<string>(missing).fill('0'), ...after].map((group) => parseInt(group, 16));
}

/** An IPv4-mapped address looks like ::ffff:a.b.c.d. Its first five groups are zero, and the sixth is 0xffff. */
const isIpv4Mapped = (groups: number[]): boolean =>
  groups.slice(0, 5).every((group) => group === 0) && groups[5] === IPV4_MAPPED_GROUP;

/**
 * The rate-limit identity of a caller. One household or host owns a whole /64 network and can rotate through it,
 * so all IPv6 addresses in one /64 share a bucket. An IPv4-mapped address counts as the IPv4 address itself.
 */
export function rateLimitKey(rawIp: string): string {
  const ip = rawIp.split('%')[0];
  if (isIP(ip) !== IPV6_VERSION) return rawIp;
  const groups = ipv6Groups(ip);
  if (isIpv4Mapped(groups)) {
    const [high, low] = [groups[6], groups[7]];
    return `${high >> 8}.${high & BYTE_MASK}.${low >> 8}.${low & BYTE_MASK}`;
  }
  const network = groups.slice(0, IPV6_NETWORK_GROUPS).map((group) => group.toString(16));
  return `${network.join(':')}::/64`;
}

let hasWarnedAboutSalt = false;

/** For tests: let the next test see the salt warning again. */
export function resetForTests(): void {
  hasWarnedAboutSalt = false;
}

/** Without a salt, anyone could rebuild an address from its hash by trying every IPv4 address. So a deployment without one is warned, once. */
function hashSalt(): string {
  const salt = config.ipHashSalt;
  const deployed = Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production';
  if (salt || hasWarnedAboutSalt || !deployed) return salt;
  hasWarnedAboutSalt = true;
  console.warn('[limits] IP_HASH_SALT is not set: stored IP hashes are not protected. Set a long random value.');
  return salt;
}

/** A salted hash of the caller's bucket. It is what we store, so the real address is never kept. */
export const hashIp = (ip: string) =>
  createHmac('sha256', hashSalt())
    .update(rateLimitKey(ip) || 'unknown')
    .digest('hex')
    .slice(0, 16);

/** Dates in ISO form are "2026-11-29T07:48:00Z". The first 10 characters are the day, and the first 13 are the hour. */
const DAY_KEY_CHARS = 10;
const HOUR_KEY_CHARS = 13;
const dayKey = () => new Date().toISOString().slice(0, DAY_KEY_CHARS);

/** If the shared store is down, a counter in this server's memory keeps the limits in force. */
async function safeOver(key: string, max: number, windowSec: number): Promise<boolean> {
  try {
    return await overLimit(key, max, windowSec);
  } catch (error) {
    console.warn('[limits] store error:', errorMessage(error));
    return memoryOverLimit(key, max, windowSec);
  }
}

export function tooManyRequests(kind: LimitKind, ip: string): Promise<boolean> {
  const { max, windowSec } = PER_IP[kind];
  return safeOver(`rl:${kind}:${hashIp(ip)}`, max, windowSec);
}

export function dailyAiBudgetSpent(): Promise<boolean> {
  return safeOver(`rl:ai:day:${dayKey()}`, DAILY_AI_CAP, DAY_SECONDS);
}

/** Whether this visitor and the whole app are both still under their AI-sentence limits. */
export async function insightAllowed(ip: string): Promise<boolean> {
  const [visitorOver, dayOver] = await Promise.all([
    tooManyRequests('insight', ip),
    safeOver(`rl:insight:day:${dayKey()}`, DAILY_INSIGHT_CAP, DAY_SECONDS),
  ]);
  return !visitorOver && !dayOver;
}

export function upstreamBudgetSpent(): Promise<boolean> {
  const hourKey = new Date().toISOString().slice(0, HOUR_KEY_CHARS);
  return safeOver(`rl:upstream:${hourKey}`, UPSTREAM_CALLS_PER_HOUR, HOUR_SECONDS);
}
