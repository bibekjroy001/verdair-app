import type { HeatDay, HeatLevel } from './heat.ts';
import type { DaySchedule, HourSlot, OutdoorAction } from './mixingWindows.ts';

export type BarKind = 'good' | 'bad' | 'neutral';

export interface Bar {
  hour: number;
  timeLabel: string;
  fraction: number;
  kind: BarKind;
  label: string;
  detail: string;
}

export interface Forecast {
  bars: Bar[];
  currentHour: number;
  summary: string;
  legend: { good: string; bad: string; note: string };
}

const MIN_SCALE_M = 1500;
const SEVERE_AQI = 200;
const MIN_FRACTION = 0.14;

const WINDOW_LABEL: Record<OutdoorAction, string> = {
  BEST_TIME: 'Good time to open windows',
  ACCEPTABLE: 'Okay to air out briefly',
  LIMIT: 'Keep windows mostly closed',
  AVOID: 'Keep windows closed',
};

const HEAT_LABEL: Record<HeatLevel, string> = {
  extreme: 'Too hot to be outside',
  hot: 'Hot: limit time in the sun',
  ok: 'Comfortable enough outside',
};

/** Hours when pollution is trapped or spread out, from the real boundary-layer heights. */
export function mixingForecast(s: DaySchedule, aqi: number): Forecast {
  const severe = aqi > SEVERE_AQI;
  const scale = Math.max(MIN_SCALE_M, ...s.slots.map((x) => x.heightMeters));
  const kindOf = (x: HourSlot): BarKind => (x.trap ? 'bad' : x.best ? 'good' : 'neutral');
  return {
    bars: s.slots.map((x) => ({
      hour: x.hour,
      timeLabel: x.timeLabel,
      fraction: Math.max(MIN_FRACTION, x.heightMeters / scale),
      kind: kindOf(x),
      label: severe ? 'Keep windows closed' : WINDOW_LABEL[x.action],
      detail: `air mixes up to ${x.heightMeters} m`,
    })),
    currentHour: s.currentHour,
    summary: severe ? 'Air is unhealthy all day. The bars show when it is least bad.' : s.summary,
    legend: { good: 'Best hours', bad: 'Worst hours', note: 'Taller bar = pollution spreads out more' },
  };
}

/** Hours of dangerous heat, from the real feels-like temperature. */
export function heatForecast(d: HeatDay): Forecast {
  const peak = Math.max(...d.slots.map((x) => x.feelsC));
  const floor = Math.min(...d.slots.map((x) => x.feelsC));
  const span = Math.max(1, peak - floor);
  return {
    bars: d.slots.map((x) => ({
      hour: x.hour,
      timeLabel: x.timeLabel,
      fraction: Math.max(MIN_FRACTION, (x.feelsC - floor) / span),
      kind: x.level === 'extreme' ? 'bad' : x.level === 'ok' ? 'good' : 'neutral',
      label: HEAT_LABEL[x.level],
      detail: `feels like ${x.feelsC}\u00B0C`,
    })),
    currentHour: d.currentHour,
    summary: d.summary,
    legend: { good: 'Cooler hours', bad: 'Hottest hours', note: 'Taller bar = hotter' },
  };
}