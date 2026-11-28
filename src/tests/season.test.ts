import { describe, expect, it } from 'vitest';
import { seasonInfo } from '../utils/season';

describe('seasonInfo', () => {
  it('flags winter smog season in Delhi in November, with stubble burning', () => {
    const s = seasonInfo(28.6, 77.2, 10);
    expect(s.winter).toBe(true);
    expect(s.note).toMatch(/stubble/);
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