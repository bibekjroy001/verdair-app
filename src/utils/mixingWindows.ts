export type OutdoorAction = 'AVOID' | 'LIMIT' | 'ACCEPTABLE' | 'BEST_TIME';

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

const HOURS = 24;
const TRAP_HOURS = [5, 11] as const;
const BEST_HOURS = [9, 18] as const;
const MIN_BEST_HEIGHT_M = 600;

export const hour12 = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;
const inRange = (h: number, [lo, hi]: readonly [number, number]) => h >= lo && h <= hi;

function runAround(flags: boolean[], seed: number): [number, number] | null {
  if (!flags[seed]) return null;
  let a = seed;
  let b = seed;
  while (a > 0 && flags[a - 1]) a--;
  while (b < HOURS - 1 && flags[b + 1]) b++;
  return [a, b];
}

const label = (run: [number, number] | null) => (run ? `${hour12(run[0])} - ${hour12(run[1] + 1)}` : null);

/**
 * Turns Open-Meteo's real hourly boundary-layer heights for the local day into outdoor-air guidance.
 * A shallow layer traps pollution near the ground; a deep layer spreads it out.
 */
export function buildSchedule(heights: (number | null)[], localHour: number): DaySchedule | null {
  if (heights.length !== HOURS || heights.some((h) => h == null || !Number.isFinite(h))) return null;
  const h = heights as number[];
  const max = Math.max(...h);
  if (max <= 0) return null;

  const slots: HourSlot[] = h.map((height, hour) => {
    const ratio = height / max;
    const best = inRange(hour, BEST_HOURS) && height >= Math.max(MIN_BEST_HEIGHT_M, 0.7 * max);
    const trap = inRange(hour, TRAP_HOURS) && ratio < 0.35;
    const action: OutdoorAction = best ? 'BEST_TIME' : ratio < 0.35 ? 'AVOID' : ratio < 0.6 ? 'LIMIT' : 'ACCEPTABLE';
    return { hour, timeLabel: `${String(hour).padStart(2, '0')}:00`, heightMeters: Math.round(height), trap, best, action };
  });

  const peak = h.indexOf(max);
  const bestRun = runAround(slots.map((s) => s.best), slots[peak].best ? peak : slots.findIndex((s) => s.best));
  const trapFlags = slots.map((s) => s.trap);
  const trapRun = runAround(trapFlags, trapFlags.indexOf(true));
  const now = slots[((localHour % HOURS) + HOURS) % HOURS];
  const bestWindow = label(bestRun);
  const worstWindow = label(trapRun);

  const summary = now.trap
    ? `Still air is trapping pollution near the ground until about ${hour12((trapRun?.[1] ?? now.hour) + 1)}.`
    : now.best
      ? 'The air is mixing well right now, so pollution spreads out.'
      : bestWindow
        ? `The air mixes best from ${bestWindow}.`
        : 'The air mixes slowly all day today, so pollution stays close to the ground.';

  return { slots, currentHour: now.hour, bestWindow, worstWindow, summary };
}