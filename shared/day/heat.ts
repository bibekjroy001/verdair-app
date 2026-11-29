import {
  HOURS_PER_DAY,
  describeHourRange,
  formatClockTime,
  formatHour,
  inSentence,
  readFullDay,
  wrapHour,
} from './clock.ts';

/** Air temperature (°C) that counts as extreme heat. */
const EXTREME_TEMP_C = 35;
/** "Feels like" temperature (°C) that counts as extreme or just hot. It includes the effect of humidity. */
const EXTREME_FEELS_C = 38;
const HOT_FEELS_C = 32;

export type HeatLevel = 'extreme' | 'hot' | 'ok';

export interface HeatSlot {
  hour: number;
  timeLabel: string;
  feelsLikeC: number;
  level: HeatLevel;
}

export interface HeatDay {
  slots: HeatSlot[];
  currentHour: number;
  worstWindow: string | null;
  saferWindow: string | null;
  summary: string;
}

export const isExtremeHeat = (temp: number, feelsLike: number): boolean =>
  temp >= EXTREME_TEMP_C || feelsLike >= EXTREME_FEELS_C;

function heatLevelFor(feelsLike: number): HeatLevel {
  if (feelsLike >= EXTREME_FEELS_C) return 'extreme';
  if (feelsLike >= HOT_FEELS_C) return 'hot';
  return 'ok';
}

/** First and last hour of the hot stretch around the day's peak, or null when no hour is hot. */
function findHotSpell(slots: HeatSlot[], feelsLikeValues: number[]): [number, number] | null {
  const peak = feelsLikeValues.indexOf(Math.max(...feelsLikeValues));
  if (slots[peak].level === 'ok') return null;
  // If any hour is extreme, only the extreme stretch counts as the worst window. Otherwise the hot stretch does.
  const flaggedLevel = slots.some((slot) => slot.level === 'extreme') ? 'extreme' : 'hot';
  let first = peak;
  let last = peak;
  if (slots[peak].level === flaggedLevel) {
    while (first > 0 && slots[first - 1].level === flaggedLevel) first--;
    while (last < HOURS_PER_DAY - 1 && slots[last + 1].level === flaggedLevel) last++;
  }
  return [first, last];
}

/** The hours outside the hot spell. Once the spell is over, the rest of today is safe until it starts tomorrow. */
function describeSaferHours([first, last]: [number, number], localHour: number): string {
  const isSpellOver = last + 1 <= localHour;
  return isSpellOver
    ? `Now, until ${formatHour(first)} tomorrow`
    : `Before ${formatHour(first)} or after ${formatHour(last + 1)}`;
}

function describeHeatNow(now: HeatSlot, worstWindow: string | null): string {
  if (now.level === 'extreme') {
    return `It feels like ${now.feelsLikeC}\u00B0C right now. Stay indoors in the shade and drink water.`;
  }
  if (!worstWindow) return 'No dangerous heat today.';
  return `The hottest hours are ${inSentence(worstWindow)}. Stay out of the sun then.`;
}

/** Hour-by-hour heat for the local day, from Open-Meteo "feels like" (apparent) temperature. */
export function buildHeatDay(feelsLikeByHour: (number | null)[], localHour: number): HeatDay | null {
  const values = readFullDay(feelsLikeByHour);
  if (!values) return null;
  const slots: HeatSlot[] = values.map((feelsLike, hour) => ({
    hour,
    timeLabel: formatClockTime(hour),
    feelsLikeC: Math.round(feelsLike),
    level: heatLevelFor(feelsLike),
  }));

  const spell = findHotSpell(slots, values);
  const worstWindow = spell ? describeHourRange(spell[0], spell[1] + 1, localHour) : null;
  const saferWindow = spell ? describeSaferHours(spell, localHour) : null;
  const now = slots[wrapHour(localHour)];
  return { slots, currentHour: now.hour, worstWindow, saferWindow, summary: describeHeatNow(now, worstWindow) };
}
