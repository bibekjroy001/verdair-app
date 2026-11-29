import { describe, expect, it } from 'vitest';
import { describeHourRange, readFullDay, formatHour, formatClockTime, inSentence } from './clock.ts';

describe('formatHour', () => {
  it('writes AM and PM, with noon as 12 PM', () => {
    expect([1, 9, 11, 12, 13, 23].map(formatHour)).toEqual(['1 AM', '9 AM', '11 AM', '12 PM', '1 PM', '11 PM']);
  });
  it('writes midnight for hour 0 and for the end of the day', () => {
    expect(formatHour(0)).toBe('midnight');
    expect(formatHour(24)).toBe('midnight');
  });
});

describe('formatClockTime', () => {
  it('pads to HH:00', () => {
    expect(formatClockTime(7)).toBe('07:00');
    expect(formatClockTime(19)).toBe('19:00');
  });
});

describe('describeHourRange', () => {
  it('ends a range at midnight instead of "12 AM"', () => {
    expect(describeHourRange(9, 24, 8)).toBe('9 AM - midnight');
  });
  it('keeps a window that is ahead or going on, and moves one that is over to tomorrow', () => {
    expect(describeHourRange(12, 14, 9)).toBe('12 PM - 2 PM');
    expect(describeHourRange(12, 14, 13)).toBe('12 PM - 2 PM');
    expect(describeHourRange(12, 14, 14)).toBe('Tomorrow 12 PM - 2 PM');
    expect(describeHourRange(12, 14, 21)).toBe('Tomorrow 12 PM - 2 PM');
  });
  it('lowers the leading "Tomorrow" inside a sentence only', () => {
    expect(inSentence('Tomorrow 12 PM - 2 PM')).toBe('tomorrow 12 PM - 2 PM');
    expect(inSentence('12 PM - 2 PM')).toBe('12 PM - 2 PM');
  });
});

describe('readFullDay', () => {
  it('returns the numbers of a complete day', () => {
    expect(readFullDay(Array(24).fill(3))).toHaveLength(24);
  });
  it('rejects a short day, a gap and a non-finite value', () => {
    expect(readFullDay([])).toBeNull();
    expect(readFullDay([...Array(23).fill(1), null])).toBeNull();
    expect(readFullDay([...Array(23).fill(1), Number.NaN])).toBeNull();
  });
});
