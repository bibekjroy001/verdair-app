import { describe, expect, it } from 'vitest';
import { buildSchedule } from '../utils/mixingWindows';

const day = Array.from({ length: 24 }, (_, h) => (h < 6 ? 80 : h < 11 ? 150 + (h - 6) * 40 : h < 13 ? 700 : h < 17 ? 1400 : 300));

describe('buildSchedule', () => {
  it('finds the worst morning and best afternoon hours from real heights', () => {
    const s = buildSchedule(day, 8)!;
    expect(s.worstWindow).toBe('5 AM - 11 AM');
    expect(s.bestWindow).toBe('1 PM - 5 PM');
    expect(s.slots[8].trap).toBe(true);
    expect(s.slots[14].action).toBe('BEST_TIME');
    expect(s.summary).toMatch(/trapping pollution/);
  });
  it('says so when the air mixes poorly all day', () => {
    const s = buildSchedule(Array(24).fill(120), 12)!;
    expect(s.bestWindow).toBeNull();
    expect(s.summary).toMatch(/all day/);
  });
  it('returns null for missing or incomplete data', () => {
    expect(buildSchedule([], 5)).toBeNull();
    expect(buildSchedule([...day.slice(0, 23), null], 5)).toBeNull();
  });
});