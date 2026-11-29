import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { isReportCategory, type ReportCategory } from '../../shared/input/communityCategories.ts';
import { errorMessage } from '../platform/errors.ts';
import { tooManyRequests } from '../platform/limits.ts';
import { roundCoord, validCoords } from '../platform/validate.ts';
import { addToCell, isPersistent, readCells } from '../services/store.ts';

/** Reports are stored in square cells of this size in degrees (about 5.5 km). A search reads every cell the radius can touch. */
const CELL_SIZE_DEGREES = 0.05;
const RADIUS_KM = 6;
/** Reports older than this are ignored. */
const REPORT_WINDOW_MS = 24 * 60 * 60 * 1000;
const MS_PER_MINUTE = 60_000;
/** Twice the Earth's average radius in km. The distance formula needs the full diameter. */
const EARTH_DIAMETER_KM = 12742;
const DEGREES_TO_RADIANS = Math.PI / 180;
/** The length of one degree of latitude, and of one degree of longitude at the equator. */
const KM_PER_DEGREE = 111.2;
/** Near the poles a degree of longitude shrinks to almost nothing, so the number of cells we read is capped. */
const MAX_CELLS_PER_SIDE = 15;
/** Stops a divide-by-zero when the latitude is exactly at a pole. */
const MIN_COS_LATITUDE = 1e-6;

type SubmitResult = { ok: true } | { ok: false; status: number; error: string };

interface Report {
  id: string;
  category: ReportCategory;
  lat: number;
  lon: number;
  time: number;
}

/**
 * A report as it is saved in Redis. The field names are short to keep rows small:
 * c = category, la = latitude, lo = longitude, t = time in ms.
 * Do not rename them, because rows that are already saved use these names.
 */
const StoredReportSchema = z.object({
  id: z.string(),
  c: z.custom<ReportCategory>(isReportCategory),
  la: z.number(),
  lo: z.number(),
  t: z.number(),
});
type StoredReport = z.infer<typeof StoredReportSchema>;

export interface CommunitySummary {
  total: number;
  byCategory: Partial<Record<ReportCategory, number>>;
  newestMinutesAgo: number | null;
  radiusKm: number;
  persistent: boolean;
}

const encodeReport = (report: Report): string => {
  const stored: StoredReport = { id: report.id, c: report.category, la: report.lat, lo: report.lon, t: report.time };
  return JSON.stringify(stored);
};

/** Rows come from a shared database, so a row that is not JSON or not a report is skipped instead of trusted. */
function decodeReport(raw: string): Report | null {
  try {
    const parsed = StoredReportSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const { id, c: category, la: lat, lo: lon, t: time } = parsed.data;
    return { id, category, lat, lon, time };
  } catch {
    return null;
  }
}

const cellOf = (lat: number, lon: number): [number, number] => [
  Math.floor(lat / CELL_SIZE_DEGREES),
  Math.floor(lon / CELL_SIZE_DEGREES),
];
const keyOf = (latCell: number, lonCell: number) => `cr:${latCell}:${lonCell}`;

/** How many cells to read on each side of the caller's own cell, so every point within RADIUS_KM is covered. */
function cellsAround(lat: number): { lat: number; lon: number } {
  const lonDegrees = RADIUS_KM / (KM_PER_DEGREE * Math.max(Math.cos(lat * DEGREES_TO_RADIANS), MIN_COS_LATITUDE));
  return {
    lat: Math.ceil(RADIUS_KM / KM_PER_DEGREE / CELL_SIZE_DEGREES),
    lon: Math.min(Math.ceil(lonDegrees / CELL_SIZE_DEGREES), MAX_CELLS_PER_SIDE),
  };
}

function surroundingKeys(lat: number, lon: number): string[] {
  const [latCell, lonCell] = cellOf(lat, lon);
  const reach = cellsAround(lat);
  const keys: string[] = [];
  for (let latStep = -reach.lat; latStep <= reach.lat; latStep++) {
    for (let lonStep = -reach.lon; lonStep <= reach.lon; lonStep++) {
      keys.push(keyOf(latCell + latStep, lonCell + lonStep));
    }
  }
  return keys;
}

/** The distance over the Earth's surface between two points, by the haversine formula. */
function distanceKm(fromLat: number, fromLon: number, toLat: number, toLon: number): number {
  const sinHalfAngleSquared = (degrees: number) => Math.sin((degrees * DEGREES_TO_RADIANS) / 2) ** 2;
  const latitudeFactor = Math.cos(fromLat * DEGREES_TO_RADIANS) * Math.cos(toLat * DEGREES_TO_RADIANS);
  const haversine = sinHalfAngleSquared(toLat - fromLat) + latitudeFactor * sinHalfAngleSquared(toLon - fromLon);
  return EARTH_DIAMETER_KM * Math.asin(Math.sqrt(haversine));
}

async function readRows(lat: number, lon: number, since: number): Promise<string[]> {
  try {
    return await readCells(surroundingKeys(lat, lon), since);
  } catch (err) {
    console.warn('[community] read failed:', errorMessage(err));
    return [];
  }
}

/** Reads the rows and keeps the reports within the radius. A report that sits in two cells is counted once. */
function reportsWithinRadius(rows: string[], lat: number, lon: number): Report[] {
  const seen = new Set<string>();
  return rows.flatMap((row) => {
    const report = decodeReport(row);
    if (!report || seen.has(report.id) || distanceKm(lat, lon, report.lat, report.lon) > RADIUS_KM) return [];
    seen.add(report.id);
    return [report];
  });
}

/** How many reports of each type are within the radius, and how long ago the newest one was made. */
export async function nearbySummary(lat: number, lon: number): Promise<CommunitySummary> {
  const now = Date.now();
  const reports = reportsWithinRadius(await readRows(lat, lon, now - REPORT_WINDOW_MS), lat, lon);
  const byCategory: CommunitySummary['byCategory'] = {};
  for (const { category } of reports) byCategory[category] = (byCategory[category] ?? 0) + 1;
  const newest = Math.max(0, ...reports.map((report) => report.time));
  const newestMinutesAgo = reports.length ? Math.max(0, Math.round((now - newest) / MS_PER_MINUTE)) : null;
  return { total: reports.length, byCategory, newestMinutesAgo, radiusKm: RADIUS_KM, persistent: isPersistent() };
}

/** Checks the report, applies the per-visitor limit and saves it. The place is rounded so a home cannot be pinpointed. */
export async function submitReport(category: unknown, lat: number, lon: number, ip: string): Promise<SubmitResult> {
  if (!isReportCategory(category)) return { ok: false, status: 400, error: 'Unknown report type.' };
  if (!validCoords(lat, lon)) return { ok: false, status: 400, error: 'Pick a city first.' };
  try {
    if (await tooManyRequests('report', ip)) {
      return { ok: false, status: 429, error: 'You have sent a few reports already. Please try again in an hour.' };
    }
    const now = Date.now();
    const [latCell, lonCell] = cellOf(lat, lon);
    const report: Report = { id: randomUUID(), category, lat: roundCoord(lat), lon: roundCoord(lon), time: now };
    await addToCell(keyOf(latCell, lonCell), now, encodeReport(report));
    return { ok: true };
  } catch (err) {
    console.warn('[community] write failed:', errorMessage(err));
    return { ok: false, status: 503, error: 'Could not save your report. Please try again.' };
  }
}

/** The neighbour reports as one line of text for the AI prompt. */
export function summaryForPrompt(summary: CommunitySummary): string {
  const { total, radiusKm } = summary;
  if (!total) return `No reports from neighbours within ${radiusKm} km in the last 24 hours.`;
  const counts = Object.entries(summary.byCategory)
    .map(([category, count]) => `${count} ${category.replace('_', ' ')}`)
    .join(', ');
  return `${total} unverified reports from neighbours within ${radiusKm} km in the last 24 hours (${counts}); newest ${summary.newestMinutesAgo} minutes ago.`;
}
