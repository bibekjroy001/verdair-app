import { describe, expect, it } from 'vitest';
import { buildSchedule } from './mixingWindows.ts';

const day = Array.from({ length: 24 }, (_, h) =>
  h < 6 ? 80 : h < 11 ? 150 + (h - 6) * 40 : h < 13 ? 700 : h < 17 ? 1400 : 300,
);

/** One day filled with 500 m, a 1000 m peak at 14:00, and `height` at `hour`: returns that hour's slot. */
const slotAt = (hour: number, height: number, max = 1000) => {
  const heights = Array<number>(24).fill(500);
  heights[14] = max;
  heights[hour] = height;
  return buildSchedule(heights, 0)!.slots[hour];
};

describe('hour slots at the exact edges', () => {
  it.each([
    [349, 'AVOID'],
    [350, 'LIMIT'],
    [599, 'LIMIT'],
    [600, 'ACCEPTABLE'],
    [1000, 'ACCEPTABLE'],
  ])('at 03:00 a layer of %d m of a 1000 m day is %s', (height, action) => {
    expect(slotAt(3, height).action).toBe(action);
  });

  it.each([
    [349, true],
    [350, false],
  ])('at 08:00 a layer of %d m is a trap: %s', (height, trap) => {
    expect(slotAt(8, height).trap).toBe(trap);
  });

  it.each([
    [4, false],
    [5, true],
    [6, true],
    [10, true],
    [11, true],
    [12, false],
  ])('a shallow layer at hour %d is a trap: %s', (hour, trap) => {
    expect(slotAt(hour, 300).trap).toBe(trap);
  });

  it.each([
    [8, false],
    [9, true],
    [10, true],
    [17, true],
    [18, true],
    [19, false],
  ])('a deep layer at hour %d is a best hour: %s', (hour, best) => {
    expect(slotAt(hour, 1000).best).toBe(best);
  });

  it.each([
    [699, false],
    [700, true],
  ])('a layer of %d m on a 1000 m day is best at noon: %s', (height, best) => {
    expect(slotAt(12, height).best).toBe(best);
  });

  it.each([
    [599, false],
    [600, true],
  ])('on a shallow 800 m day the 600 m floor decides: %d m is best at noon: %s', (height, best) => {
    expect(slotAt(12, height, 800).best).toBe(best);
  });
});

describe('window labels at the exact edges', () => {
  // Shallow from 00:00 to 12:00 and deep from 13:00, so the only trap hours are the 5 to 11 allowed ones.
  const morningTrap = Array.from({ length: 24 }, (_, h) => (h < 13 ? 300 : 1000));
  // 1400 is exactly 70% of the 2000 m peak: hours 10 to 18 qualify, 9 (1399) and 19 (1400, but outside 9 to 18) do not.
  const lateBest = Array.from({ length: 24 }, (_, h) =>
    h === 14 ? 2000 : h === 9 ? 1399 : h === 8 || h === 19 || (h >= 10 && h <= 18) ? 1400 : 100,
  );

  it('runs the trap window from 05:00 to the end of 11:00 and not an hour further', () => {
    const s = buildSchedule(morningTrap, 0)!;
    expect(s.worstWindow).toBe('5 AM - 12 PM');
    expect(s.slots.filter((slot) => slot.trap).map((slot) => slot.hour)).toEqual([5, 6, 7, 8, 9, 10, 11]);
  });

  it('runs the best window across exactly the qualifying hours', () => {
    expect(buildSchedule(lateBest, 0)!.bestWindow).toBe('10 AM - 7 PM');
  });

  it('starts the best window at the first qualifying hour when the peak is not a best hour', () => {
    const peakAtNight = Array.from({ length: 24 }, (_, h) => (h === 2 ? 2000 : h >= 10 && h <= 12 ? 1500 : 100));
    expect(buildSchedule(peakAtNight, 0)!.bestWindow).toBe('10 AM - 1 PM');
  });
});

describe('buildSchedule', () => {
  it('finds the worst morning and best afternoon hours from real heights', () => {
    const s = buildSchedule(day, 8)!;
    expect(s.worstWindow).toBe('5 AM - 11 AM');
    expect(s.bestWindow).toBe('1 PM - 5 PM');
    expect(s.slots[8].trap).toBe(true);
    expect(s.slots[14].action).toBe('BEST_TIME');
    expect(s.summary).toMatch(/trapping pollution/);
  });
  it('keeps windows that are ahead or ongoing as they are', () => {
    expect(buildSchedule(day, 3)!.bestWindow).toBe('1 PM - 5 PM');
    expect(buildSchedule(day, 14)!.bestWindow).toBe('1 PM - 5 PM');
    expect(buildSchedule(day, 14)!.worstWindow).toBe('Tomorrow 5 AM - 11 AM');
  });
  it('labels a window that is already over as tomorrow (Riyadh at 21:15)', () => {
    const s = buildSchedule(day, 21)!;
    expect(s.bestWindow).toBe('Tomorrow 1 PM - 5 PM');
    expect(s.worstWindow).toBe('Tomorrow 5 AM - 11 AM');
    expect(s.summary).toBe('The air mixes best from tomorrow 1 PM - 5 PM.');
  });
  it('treats a window as over from the hour it ends', () => {
    expect(buildSchedule(day, 16)!.bestWindow).toBe('1 PM - 5 PM');
    expect(buildSchedule(day, 17)!.bestWindow).toBe('Tomorrow 1 PM - 5 PM');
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

  it('returns null when every layer height is zero', () => {
    expect(buildSchedule(Array(24).fill(0), 5)).toBeNull();
  });
});
