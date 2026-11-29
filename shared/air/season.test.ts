import { describe, expect, it } from 'vitest';
import { seasonInfo } from './season.ts';

describe('seasonInfo', () => {
  it('flags winter smog season in Delhi in November, with stubble burning', () => {
    const s = seasonInfo(28.6, 77.2, 10);
    expect(s.winter).toBe(true);
    expect(s.note).toMatch(/stubble/);
  });
  it('mentions crop-stubble burning in October in northern India, although it is not winter yet', () => {
    const s = seasonInfo(28.6, 77.2, 9);
    expect(s.winter).toBe(false);
    expect(s.note).toMatch(/^Not winter smog season here\. Crop-stubble burning/);
  });
  it('has no stubble note outside northern India or outside October and November', () => {
    expect(seasonInfo(19.07, 72.88, 9).note).toBe('Not winter smog season here.');
    expect(seasonInfo(28.6, 77.2, 8).note).toBe('Not winter smog season here.');
    expect(seasonInfo(51.5, -0.1, 11).note).not.toMatch(/stubble/);
  });
  it('is not winter in the tropics or in summer', () => {
    expect(seasonInfo(19.07, 72.88, 10).winter).toBe(false);
    expect(seasonInfo(28.6, 77.2, 6).winter).toBe(false);
  });
  it('uses the southern winter for the southern hemisphere', () => {
    expect(seasonInfo(-33.9, 151.2, 6).winter).toBe(true);
    expect(seasonInfo(-33.9, 151.2, 11).winter).toBe(false);
  });
});
