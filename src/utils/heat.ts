import { hour12 } from './mixingWindows.ts';

const EXTREME_TEMP_C = 35;
const EXTREME_FEELS_C = 38;
const HOT_FEELS_C = 32;
const HOURS = 24;

export type HeatLevel = 'extreme' | 'hot' | 'ok';

export interface HeatSlot {
  hour: number;
  timeLabel: string;
  feelsC: number;
  level: HeatLevel;
}

export interface HeatDay {
  slots: HeatSlot[];
  currentHour: number;
  worstWindow: string | null;
  saferWindow: string | null;
  summary: string;
}

export const isExtremeHeat = (temp: number, feelsLike: number) => temp >= EXTREME_TEMP_C || feelsLike >= EXTREME_FEELS_C;

const levelOf = (feels: number): HeatLevel => (feels >= EXTREME_FEELS_C ? 'extreme' : feels >= HOT_FEELS_C ? 'hot' : 'ok');

/** Hour-by-hour heat from Open-Meteo's apparent temperature (what the weather feels like) for the local day. */
export function buildHeatDay(feels: (number | null)[], localHour: number): HeatDay | null {
  if (feels.length !== HOURS || feels.some((v) => v == null || !Number.isFinite(v))) return null;
  const values = feels as number[];
  const slots: HeatSlot[] = values.map((feelsC, hour) => ({ hour, timeLabel: `${String(hour).padStart(2, '0')}:00`, feelsC: Math.round(feelsC), level: levelOf(feelsC) }));

  const flagged = slots.some((s) => s.level === 'extreme') ? 'extreme' : 'hot';
  const peak = values.indexOf(Math.max(...values));
  let a = peak;
  let b = peak;
  if (slots[peak].level === flagged) {
    while (a > 0 && slots[a - 1].level === flagged) a--;
    while (b < HOURS - 1 && slots[b + 1].level === flagged) b++;
  }
  const hasHeat = slots[peak].level !== 'ok';
  const worstWindow = hasHeat ? `${hour12(a)} - ${hour12(b + 1)}` : null;
  const saferWindow = hasHeat ? `Before ${hour12(a)} or after ${hour12(b + 1)}` : null;
  const now = slots[((localHour % HOURS) + HOURS) % HOURS];

  const summary =
    now.level === 'extreme'
      ? `It feels like ${now.feelsC}\u00B0C right now. Stay indoors in the shade and drink water.`
      : worstWindow
        ? `The hottest hours are ${worstWindow}. Stay out of the sun then.`
        : 'No dangerous heat today.';
  return { slots, currentHour: now.hour, worstWindow, saferWindow, summary };
}