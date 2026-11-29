import {
  HOURS_PER_DAY,
  describeHourRange,
  formatClockTime,
  formatHour,
  inSentence,
  readFullDay,
  wrapHour,
} from './clock.ts';

export type OutdoorAction = 'AVOID' | 'LIMIT' | 'ACCEPTABLE' | 'BEST_TIME';

/**
 * Mixing height (called boundary layer height in weather data) is how high the air mixes upwards.
 * A low mixing height traps pollution near the ground. A high one spreads it out.
 * `trap` marks an hour with a trapped layer. `best` marks an hour that is good for outdoor exercise.
 */
export interface HourSlot {
  hour: number;
  timeLabel: string;
  heightMeters: number;
  trap: boolean;
  best: boolean;
  action: OutdoorAction;
}

export interface DaySchedule {
  slots: HourSlot[];
  currentHour: number;
  bestWindow: string | null;
  worstWindow: string | null;
  summary: string;
}

type HourRange = readonly [first: number, last: number];

/** Hours of the day (first and last) when the mixing layer is usually still shallow: before dawn to late morning. */
const TRAP_HOURS: HourRange = [5, 11];
/** Hours of the day when the mixing layer is usually deep enough for outdoor exercise. */
const BEST_HOURS: HourRange = [9, 18];
/** A best hour must also reach at least this height in metres. */
const MIN_BEST_HEIGHT_M = 600;
/** Heights are compared with the tallest layer of the day. Below the trap ratio the air is stagnant, below the limit ratio it mixes poorly. */
const TRAP_RATIO = 0.35;
const LIMIT_RATIO = 0.6;
const BEST_RATIO = 0.7;

const isHourInRange = (hour: number, [first, last]: HourRange): boolean => hour >= first && hour <= last;

/** The unbroken run of true flags that contains `seedHour`, as [first, last]. Null when that hour is not flagged. */
function findRunAround(flags: boolean[], seedHour: number): [number, number] | null {
  if (!flags[seedHour]) return null;
  let first = seedHour;
  let last = seedHour;
  while (first > 0 && flags[first - 1]) first--;
  while (last < HOURS_PER_DAY - 1 && flags[last + 1]) last++;
  return [first, last];
}

const describeRun = (run: [number, number] | null, localHour: number): string | null =>
  run ? describeHourRange(run[0], run[1] + 1, localHour) : null;

function chooseAction(ratio: number, isBest: boolean): OutdoorAction {
  if (isBest) return 'BEST_TIME';
  if (ratio < TRAP_RATIO) return 'AVOID';
  if (ratio < LIMIT_RATIO) return 'LIMIT';
  return 'ACCEPTABLE';
}

function buildSlot(height: number, hour: number, tallestHeight: number): HourSlot {
  const ratio = height / tallestHeight;
  const best = isHourInRange(hour, BEST_HOURS) && height >= Math.max(MIN_BEST_HEIGHT_M, BEST_RATIO * tallestHeight);
  const trap = isHourInRange(hour, TRAP_HOURS) && ratio < TRAP_RATIO;
  return {
    hour,
    timeLabel: formatClockTime(hour),
    heightMeters: Math.round(height),
    trap,
    best,
    action: chooseAction(ratio, best),
  };
}

function describeMixingNow(now: HourSlot, nowTrapRun: [number, number] | null, bestWindow: string | null): string {
  if (nowTrapRun)
    return `Still air is trapping pollution near the ground until about ${formatHour(nowTrapRun[1] + 1)}.`;
  if (now.best) return 'The air is mixing well right now, so pollution spreads out.';
  if (bestWindow) return `The air mixes best from ${inSentence(bestWindow)}.`;
  return 'The air mixes slowly all day today, so pollution stays close to the ground.';
}

/** Turns the 24 hourly mixing heights from Open-Meteo into outdoor-air guidance for the local day. */
export function buildSchedule(mixingHeights: (number | null)[], localHour: number): DaySchedule | null {
  const heights = readFullDay(mixingHeights);
  if (!heights) return null;
  const tallestHeight = Math.max(...heights);
  if (tallestHeight <= 0) return null;

  const slots = heights.map((height, hour) => buildSlot(height, hour, tallestHeight));
  const bestFlags = slots.map((slot) => slot.best);
  const trapFlags = slots.map((slot) => slot.trap);
  const peakHour = heights.indexOf(tallestHeight);
  // Start from the tallest hour when it is a best hour. Otherwise start from the first best hour.
  const bestSeedHour = bestFlags[peakHour] ? peakHour : bestFlags.indexOf(true);
  const now = slots[wrapHour(localHour)];
  const bestWindow = describeRun(findRunAround(bestFlags, bestSeedHour), localHour);
  const trapRun = findRunAround(trapFlags, trapFlags.indexOf(true));

  return {
    slots,
    currentHour: now.hour,
    bestWindow,
    worstWindow: describeRun(trapRun, localHour),
    summary: describeMixingNow(now, findRunAround(trapFlags, now.hour), bestWindow),
  };
}
