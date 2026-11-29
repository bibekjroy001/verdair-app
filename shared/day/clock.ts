export const HOURS_PER_DAY = 24;
const HOURS_ON_CLOCK_FACE = 12;

/** Keeps any hour number inside 0 to 23, so 24 becomes 0 and -1 becomes 23. */
export const wrapHour = (hour: number): number => ((hour % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;

/** "9 AM", "12 PM" and "midnight". Hour 0 or 24 reads as midnight so a range never ends at "12 AM". */
export function formatHour(hour: number): string {
  const hourOfDay = hour % HOURS_PER_DAY;
  if (hourOfDay === 0) return 'midnight';
  const clockHour = hourOfDay % HOURS_ON_CLOCK_FACE || HOURS_ON_CLOCK_FACE;
  const suffix = hourOfDay < HOURS_ON_CLOCK_FACE ? 'AM' : 'PM';
  return `${clockHour} ${suffix}`;
}

/** "07:00" style label for one hour. */
export const formatClockTime = (hour: number): string => `${String(hour).padStart(2, '0')}:00`;

const TOMORROW = 'Tomorrow';

/**
 * A time range from hour `from` up to (not including) hour `to`.
 * If the range is already over today, it is the next one, so we label it as tomorrow's instead of pointing at the past.
 */
export function describeHourRange(from: number, to: number, localHour: number): string {
  const range = `${formatHour(from)} - ${formatHour(to)}`;
  return to <= localHour ? `${TOMORROW} ${range}` : range;
}

/** Turns a leading "Tomorrow" into "tomorrow" so the label reads well in the middle of a sentence. */
export const inSentence = (rangeLabel: string): string =>
  rangeLabel.replace(new RegExp(`^${TOMORROW}`), TOMORROW.toLowerCase());

/** The 24 hourly values as plain numbers. Gives null if the day is short or has a missing value. */
export function readFullDay(values: (number | null)[]): number[] | null {
  const numbers = values.filter((value): value is number => value != null && Number.isFinite(value));
  const isComplete = values.length === HOURS_PER_DAY && numbers.length === HOURS_PER_DAY;
  return isComplete ? numbers : null;
}
