import { plainAqiLabel } from '../advice/airQualityAdvice.ts';
import type { HeatDay, HeatLevel, HeatSlot } from './heat.ts';
import type { DaySchedule, HourSlot, OutdoorAction } from './mixingWindows.ts';
import { AQI } from '../air/thresholds.ts';

export type BarKind = 'good' | 'bad' | 'neutral';

export interface Bar {
  hour: number;
  timeLabel: string;
  /** Bar height from 0 to 1. */
  fraction: number;
  kind: BarKind;
  label: string;
  detail: string;
}

export interface Forecast {
  bars: Bar[];
  currentHour: number;
  summary: string;
  /** Extra winter-smog sentence, or null when it does not apply. Set by the server. */
  winterNote: string | null;
  legend: { good: string; bad: string; note: string };
}

/** The mixing-height chart is scaled to at least this height (metres), so a low day does not fill the whole chart. */
const MIN_SCALE_M = 1500;
/** The shortest bar, so every hour stays visible. */
const MIN_FRACTION = 0.14;

/** Wording while the air is fine. Opening a window is only suggested here, never when the AQI is above AQI.FINE. */
const WINDOW_LABEL: Record<OutdoorAction, string> = {
  BEST_TIME: 'Good time to open windows',
  ACCEPTABLE: 'Okay to air out briefly',
  LIMIT: 'Keep windows mostly closed',
  AVOID: 'Keep windows closed',
};

/** Wording while the air is worse than fine. Windows are never suggested. The best hours are for short outings only. */
const POLLUTED_LABEL: Record<OutdoorAction, string> = {
  ...WINDOW_LABEL,
  BEST_TIME: 'Best hours for a short outing',
  ACCEPTABLE: 'Fair hours: keep outings short',
};

const LEAST_BAD = 'Least bad hours';

const HEAT_LABEL: Record<HeatLevel, string> = {
  extreme: 'Too hot to be outside',
  hot: 'Hot: limit time in the sun',
  ok: 'Comfortable enough outside',
};

const HEAT_KIND: Record<HeatLevel, BarKind> = { extreme: 'bad', hot: 'neutral', ok: 'good' };

function mixingKind(slot: HourSlot): BarKind {
  if (slot.trap) return 'bad';
  return slot.best ? 'good' : 'neutral';
}

function mixingLabel(slot: HourSlot, aqi: number): string {
  if (aqi <= AQI.FINE) return WINDOW_LABEL[slot.action];
  // The legend calls the green bars "Least bad hours" when the air is very bad, so the labels must agree.
  if (aqi > AQI.UNHEALTHY) return slot.best ? LEAST_BAD : WINDOW_LABEL.AVOID;
  return POLLUTED_LABEL[slot.action];
}

function mixingBar(slot: HourSlot, scaleM: number, aqi: number): Bar {
  return {
    hour: slot.hour,
    timeLabel: slot.timeLabel,
    fraction: Math.max(MIN_FRACTION, slot.heightMeters / scaleM),
    kind: mixingKind(slot),
    label: mixingLabel(slot, aqi),
    detail: `air mixes up to ${slot.heightMeters} m`,
  };
}

function heatBar(slot: HeatSlot, coolestC: number, rangeC: number): Bar {
  return {
    hour: slot.hour,
    timeLabel: slot.timeLabel,
    fraction: Math.max(MIN_FRACTION, (slot.feelsLikeC - coolestC) / rangeC),
    kind: HEAT_KIND[slot.level],
    label: HEAT_LABEL[slot.level],
    detail: `feels like ${slot.feelsLikeC}\u00B0C`,
  };
}

/** Shows which hours trap pollution and which spread it out. */
export function mixingForecast(schedule: DaySchedule, aqi: number): Forecast {
  const isVeryBad = aqi > AQI.UNHEALTHY;
  const scaleM = Math.max(MIN_SCALE_M, ...schedule.slots.map((slot) => slot.heightMeters));
  return {
    bars: schedule.slots.map((slot) => mixingBar(slot, scaleM, aqi)),
    currentHour: schedule.currentHour,
    winterNote: null,
    summary: isVeryBad
      ? `${plainAqiLabel(aqi).label} air right now. The bars show when it is least bad.`
      : schedule.summary,
    legend: {
      good: isVeryBad ? LEAST_BAD : 'Best hours',
      bad: 'Worst hours',
      note: 'Taller bar = pollution spreads out more',
    },
  };
}

/** Shows which hours are dangerously hot, using the "feels like" temperature. */
export function heatForecast(heatDay: HeatDay): Forecast {
  const temperatures = heatDay.slots.map((slot) => slot.feelsLikeC);
  const coolestC = Math.min(...temperatures);
  const rangeC = Math.max(1, Math.max(...temperatures) - coolestC); // a flat day must not divide by zero
  return {
    bars: heatDay.slots.map((slot) => heatBar(slot, coolestC, rangeC)),
    currentHour: heatDay.currentHour,
    winterNote: null,
    summary: heatDay.summary,
    legend: { good: 'Cooler hours', bad: 'Hottest hours', note: 'Taller bar = hotter' },
  };
}
