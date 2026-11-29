import { describe, expect, it } from 'vitest';
import { getFogLevel, fogOutlook, isFoggyNow } from './fog.ts';

const clear = Array(48).fill(10000) as number[];
const codes = Array(48).fill(0) as number[];

describe('fog outlook', () => {
  it('classifies visibility like the IMD', () => {
    expect(getFogLevel(20)).toBe('very dense');
    expect(getFogLevel(100)).toBe('dense');
    expect(getFogLevel(300)).toBe('moderate');
    expect(getFogLevel(800)).toBe('shallow');
  });

  it('describes tomorrow-morning fog from hourly data', () => {
    const vis = [...clear];
    const c = [...codes];
    [27, 28, 29, 30].forEach((i, k) => {
      vis[i] = [100, 80, 60, 120][k];
      c[i] = 45;
    });
    const f = fogOutlook(vis, c, 14)!;
    expect(f.level).toBe('dense');
    expect(f.minVisibilityM).toBe(60);
    expect(f.isActiveNow).toBe(false);
    expect(f.span).toBe('3 AM - 7 AM');
    expect(f.label).toMatch(/tomorrow from 3 AM - 7 AM/);
  });

  it('reports fog that is happening now', () => {
    const vis = [...clear];
    vis[6] = 40;
    vis[7] = 90;
    const f = fogOutlook(vis, codes, 6)!;
    expect(f.isActiveNow).toBe(true);
    expect(f.level).toBe('very dense');
    expect(f.label).toMatch(/right now until about 8 AM/);
  });

  it('ends a fog that lasts into the night at midnight, not "12 AM"', () => {
    const vis = [...clear];
    [21, 22, 23].forEach((i) => {
      vis[i] = 150;
    });
    const f = fogOutlook(vis, codes, 20)!;
    expect(f.span).toBe('9 PM - midnight');
    expect(f.label).toMatch(/9 PM - midnight/);
  });

  it('knows fog is happening now from the outlook or from live visibility', () => {
    expect(isFoggyNow({ ...fogOutlook([...clear.slice(0, 6), 90, ...clear.slice(7)], codes, 6)! }, 10000)).toBe(true);
    expect(isFoggyNow(null, 600)).toBe(true);
    expect(isFoggyNow(null, 1000)).toBe(false);
    expect(isFoggyNow(null, null)).toBe(false);
    const later = fogOutlook(
      clear.map((v, i) => (i === 30 ? 90 : v)),
      codes,
      10,
    )!;
    expect(isFoggyNow(later, 10000)).toBe(false);
  });

  it('returns null when the next 24 hours are clear', () => {
    expect(fogOutlook(clear, codes, 10)).toBeNull();
  });

  it('names fog two days out and reports a fog code that has no visibility reading', () => {
    const vis: (number | null)[] = Array(72).fill(10000);
    const fogCodes: (number | null)[] = Array(72).fill(0);
    vis[50] = null;
    fogCodes[50] = 48;
    const f = fogOutlook(vis, fogCodes, 40)!;
    expect(f.label).toMatch(/expected in two days/);
    expect(f.minVisibilityM).toBe(999);
  });
});
