import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nearbySummary, submitReport, summaryForPrompt } from './community.ts';
import * as store from './store.ts';

vi.mock('./store.ts', async (orig) => {
  const real = await orig<typeof store>();
  return { ...real, readCells: vi.fn(real.readCells), addToCell: vi.fn(real.addToCell) };
});

const hours = (n: number) => Date.now() - n * 3_600_000;
const row = (o: Partial<{ id: string; c: string; la: number; lo: number; t: number }> = {}) =>
  JSON.stringify({ id: 'id', c: 'waste_burning', la: 10, lo: 20, t: Date.now(), ...o });
const seed = (lat: number, lon: number, raw: string, ts = Date.now()) =>
  store.addToCell(`cr:${Math.floor(lat / 0.05)}:${Math.floor(lon / 0.05)}`, ts, raw);

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => vi.restoreAllMocks());

describe('nearbySummary', () => {
  it('counts nearby reports by category and reports how recent the newest is', async () => {
    const [lat, lon] = [10.01, 20.01];
    await seed(lat, lon, row({ id: 'a', t: hours(3) }), hours(3));
    await seed(lat, lon, row({ id: 'b', c: 'diesel_genset', t: hours(1) }), hours(1));
    await seed(lat, lon, row({ id: 'c', t: hours(2) }), hours(2));
    const s = await nearbySummary(lat, lon);
    expect(s).toMatchObject({ total: 3, byCategory: { waste_burning: 2, diesel_genset: 1 }, radiusKm: 6, persistent: false });
    expect(s.newestMinutesAgo).toBe(60);
  });

  it('is empty, with no newest time, where nothing was reported', async () => {
    expect(await nearbySummary(-45, 100)).toMatchObject({ total: 0, byCategory: {}, newestMinutesAgo: null });
  });

  it('includes reports from neighbouring cells inside 6 km but not farther ones', async () => {
    const [lat, lon] = [30.02, 40.02];
    await seed(30.055, lon, row({ id: 'near', la: 30.055, lo: lon }));
    await seed(30.09, lon, row({ id: 'far', la: 30.09, lo: lon }));
    expect((await nearbySummary(lat, lon)).total).toBe(1);
  });

  it('counts a report only once even if it is stored twice', async () => {
    const [lat, lon] = [31.0, 41.0];
    await seed(lat, lon, row({ id: 'dup', la: lat, lo: lon }));
    await seed(lat, lon, row({ id: 'dup', la: lat, lo: lon }));
    expect((await nearbySummary(lat, lon)).total).toBe(1);
  });

  it('skips malformed rows and unknown categories', async () => {
    const [lat, lon] = [32.0, 42.0];
    await seed(lat, lon, 'not json');
    await seed(lat, lon, row({ id: 'x', c: 'aliens', la: lat, lo: lon }));
    await seed(lat, lon, row({ id: 'ok', la: lat, lo: lon }));
    expect((await nearbySummary(lat, lon)).total).toBe(1);
  });

  it('ignores reports older than 24 hours', async () => {
    const [lat, lon] = [33.0, 43.0];
    await seed(lat, lon, row({ id: 'old', la: lat, lo: lon, t: hours(30) }), hours(30));
    expect((await nearbySummary(lat, lon)).total).toBe(0);
  });

  it('answers with an empty summary when the store fails', async () => {
    vi.mocked(store.readCells).mockRejectedValueOnce(new Error('down'));
    expect((await nearbySummary(34, 44)).total).toBe(0);
    expect(console.warn).toHaveBeenCalledWith('[community] read failed:', 'down');
    vi.mocked(store.readCells).mockRejectedValueOnce('odd');
    expect((await nearbySummary(34, 44)).total).toBe(0);
  });
});

describe('submitReport', () => {
  it('rejects unknown categories and bad coordinates', async () => {
    expect(await submitReport('hack', 1, 1, '203.0.113.50')).toEqual({ ok: false, status: 400, error: 'Unknown report type.' });
    expect(await submitReport('waste_burning', 99, 1, '203.0.113.50')).toEqual({ ok: false, status: 400, error: 'Pick a city first.' });
  });

  it('stores a report with coordinates rounded to 2 decimals and no IP', async () => {
    expect(await submitReport('construction_dust', 35.12345, 45.6789, '203.0.113.51')).toEqual({ ok: true });
    const [key, , member] = vi.mocked(store.addToCell).mock.calls.at(-1)!;
    expect(key).toBe('cr:702:913');
    const saved = JSON.parse(member);
    expect(saved).toMatchObject({ c: 'construction_dust', la: 35.12, lo: 45.68 });
    expect(member).not.toContain('203.0.113.51');
    expect((await nearbySummary(35.12, 45.68)).byCategory.construction_dust).toBe(1);
  });

  it('limits one visitor to 3 reports an hour', async () => {
    const send = () => submitReport('waste_burning', 36, 46, '203.0.113.52');
    expect([await send(), await send(), await send()].every((r) => r.ok)).toBe(true);
    expect(await send()).toMatchObject({ ok: false, status: 429 });
  });

  it('answers 503 when the store cannot save', async () => {
    vi.mocked(store.addToCell).mockRejectedValueOnce(new Error('down'));
    expect(await submitReport('waste_burning', 37, 47, '203.0.113.53')).toMatchObject({ ok: false, status: 503 });
    vi.mocked(store.addToCell).mockRejectedValueOnce('odd');
    expect(await submitReport('waste_burning', 37, 47, '203.0.113.54')).toMatchObject({ ok: false, status: 503 });
  });
});

describe('summaryForPrompt', () => {
  const base = { byCategory: {}, newestMinutesAgo: null, radiusKm: 6, persistent: false };
  it('says plainly when there are no reports', () => {
    expect(summaryForPrompt({ ...base, total: 0 })).toBe('No reports from neighbours within 6 km in the last 24 hours.');
  });
  it('lists categories and marks the reports as unverified', () => {
    const text = summaryForPrompt({ ...base, total: 3, byCategory: { waste_burning: 2, diesel_genset: 1 }, newestMinutesAgo: 12 });
    expect(text).toContain('3 unverified reports');
    expect(text).toContain('2 waste burning, 1 diesel genset');
    expect(text).toContain('newest 12 minutes ago');
  });
});

