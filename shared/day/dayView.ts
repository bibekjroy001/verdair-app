import type { Forecast } from './forecastBars.ts';
import type { LivePayload } from '../types.ts';
import { AQI } from '../air/thresholds.ts';
import { heatForecast, mixingForecast } from './forecastBars.ts';
import { buildHeatDay, isExtremeHeat } from './heat.ts';
import { buildSchedule } from './mixingWindows.ts';

/** The parts of a live payload that the day view reads. The server has them before it builds `display`. */
export type DayInput = Pick<LivePayload, 'atmosphere' | 'hourlyFeelsLike' | 'mixingHeights'>;

/** Lowest "feels like" temperature (°C) at which the night counts as cold. */
const COLD_NIGHT_C = 15;

const hasExtremeHeat = ({ atmosphere }: DayInput): boolean =>
  isExtremeHeat(atmosphere.temp, atmosphere.feelsLike ?? atmosphere.temp);

/** Extreme heat takes over the forecast. Otherwise it shows when the air mixes and clears. */
export function pickForecast(input: DayInput, aqi: number): Forecast | null {
  const { localHour } = input.atmosphere;
  const heatDay = hasExtremeHeat(input) ? buildHeatDay(input.hourlyFeelsLike ?? [], localHour) : null;
  if (heatDay) return heatForecast(heatDay);
  const schedule = buildSchedule(input.mixingHeights, localHour);
  return schedule ? mixingForecast(schedule, aqi) : null;
}

/** True when any hour is cold, or when we have no hourly data to say otherwise. */
export function hasColdNights(input: DayInput): boolean {
  const feelsLike = (input.hourlyFeelsLike ?? []).filter((value): value is number => value != null);
  return feelsLike.length === 0 || Math.min(...feelsLike) <= COLD_NIGHT_C;
}

/** Heat leads the headline only while the air itself is not the bigger danger. */
export function isHeatHeadline(input: DayInput, aqi: number): boolean {
  return aqi <= AQI.POOR && hasExtremeHeat(input);
}
