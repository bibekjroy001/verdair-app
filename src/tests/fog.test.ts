import { describe, expect, it } from 'vitest';
import { fogLevel, fogOutlook } from '../utils/fog';

const clear = Array(48).fill(10000) as number[];
const codes = Array(48).fill(0) as number[];

describe('fog outlook', () => {
  it('classifies visibility like the IMD', () => {
    expect(fogLevel(20)).toBe('very dense');
    expect(fogLevel(100)).toBe('dense');
    expect(fogLevel(300)).toBe('moderate');
    expect(fogLevel(800)).toBe('shallow');
  });

  it('describes tomorrow-morning fog from hourly data', () => {
    const vis = [...clear];
    const c = [...codes];
    [27, 28, 29, 30].forEach((i, k) => { vis[i] = [100, 80, 60, 120][k]; c[i] = 45; });
    const f = fogOutlook(vis, c, 14)!;
    expect(f.level).toBe('dense');
    expect(f.minVisibilityM).toBe(60);
    expect(f.activeNow).toBe(false);
    expect(f.span).toBe('3 AM - 7 AM');
    expect(f.label).toMatch(/tomorrow from 3 AM - 7 AM/);
  });

  it('reports fog that is happening now', () => {
    const vis = [...clear];
    vis[6] = 40; vis[7] = 90;
    const f = fogOutlook(vis, codes, 6)!;
    expect(f.activeNow).toBe(true);
    expect(f.level).toBe('very dense');
    expect(f.label).toMatch(/right now until about 8 AM/);
  });

  it('returns null when the next 24 hours are clear', () => {
    expect(fogOutlook(clear, codes, 10)).toBeNull();
  });
});