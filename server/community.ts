import { createHash, randomUUID } from 'node:crypto';
import { addToCell, isPersistent, overLimit, readCells } from './store.ts';
import { isReportCategory, type ReportCategory } from '../src/utils/communityCategories.ts';

const CELL_DEG = 0.05;
const RADIUS_KM = 6;
const WINDOW_MS = 24 * 60 * 60 * 1000;
const REPORTS_PER_HOUR = 3;

interface Stored {
  id: string;
  c: ReportCategory;
  la: number;
  lo: number;
  t: number;
}

export interface CommunitySummary {
  total: number;
  byCategory: Partial<Record<ReportCategory, number>>;
  newestMinutesAgo: number | null;
  radiusKm: number;
  persistent: boolean;
}

const cellOf = (lat: number, lon: number) => [Math.floor(lat / CELL_DEG), Math.floor(lon / CELL_DEG)];
const keyOf = (i: number, j: number) => `cr:${i}:${j}`;

function surroundingKeys(lat: number, lon: number): string[] {
  const [i, j] = cellOf(lat, lon);
  const keys: string[] = [];
  for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) keys.push(keyOf(i + di, j + dj));
  return keys;
}

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * rad) / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLon - aLon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function nearbySummary(lat: number, lon: number): Promise<CommunitySummary> {
  const now = Date.now();
  let rows: string[] = [];
  try {
    rows = await readCells(surroundingKeys(lat, lon), now - WINDOW_MS);
  } catch (err) {
    console.warn('[community] read failed:', err instanceof Error ? err.message : err);
  }
  const seen = new Set<string>();
  const byCategory: CommunitySummary['byCategory'] = {};
  let total = 0;
  let newest = 0;
  for (const raw of rows) {
    let r: Stored;
    try {
      r = JSON.parse(raw);
    } catch {
      continue;
    }
    if (seen.has(r.id) || !isReportCategory(r.c) || distanceKm(lat, lon, r.la, r.lo) > RADIUS_KM) continue;
    seen.add(r.id);
    total += 1;
    byCategory[r.c] = (byCategory[r.c] ?? 0) + 1;
    newest = Math.max(newest, r.t);
  }
  return { total, byCategory, newestMinutesAgo: total ? Math.max(0, Math.round((now - newest) / 60000)) : null, radiusKm: RADIUS_KM, persistent: isPersistent() };
}

export async function submitReport(category: unknown, lat: number, lon: number, ip: string): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!isReportCategory(category)) return { ok: false, status: 400, error: 'Unknown report type.' };
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { ok: false, status: 400, error: 'Pick a city first.' };
  const who = createHash('sha256').update(ip || 'unknown').digest('hex').slice(0, 16);
  try {
    if (await overLimit(`rl:report:${who}`, REPORTS_PER_HOUR, 3600)) {
      return { ok: false, status: 429, error: 'You have sent a few reports already. Please try again in an hour.' };
    }
    const now = Date.now();
    const [i, j] = cellOf(lat, lon);
    const stored: Stored = { id: randomUUID(), c: category, la: round2(lat), lo: round2(lon), t: now };
    await addToCell(keyOf(i, j), now, JSON.stringify(stored));
    return { ok: true };
  } catch (err) {
    console.warn('[community] write failed:', err instanceof Error ? err.message : err);
    return { ok: false, status: 503, error: 'Could not save your report. Please try again.' };
  }
}

export function summaryForPrompt(s: CommunitySummary): string {
  if (!s.total) return `No reports from neighbours within ${s.radiusKm} km in the last 24 hours.`;
  const parts = Object.entries(s.byCategory).map(([k, n]) => `${n} ${k.replace('_', ' ')}`).join(', ');
  return `${s.total} unverified reports from neighbours within ${s.radiusKm} km in the last 24 hours (${parts}); newest ${s.newestMinutesAgo} minutes ago.`;
}
