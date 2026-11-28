import type { LivePayload } from '../types';
import { heatForecast, mixingForecast } from './forecastBars';
import { buildHeatDay, isExtremeHeat } from './heat';
import { buildSchedule } from './mixingWindows';

const COLD_NIGHT_C = 15;
const HEAT_HEADLINE_MAX_AQI = 150;

/** Extreme heat takes over the forecast; otherwise it shows when the air mixes and clears. */
export function pickForecast(p: LivePayload, aqi: number) {
  const { localHour, temp, feelsLike } = p.atmosphere;
  const heat = isExtremeHeat(temp, feelsLike ?? temp) ? buildHeatDay(p.hourlyFeelsLike ?? [], localHour) : null;
  if (heat) return heatForecast(heat);
  const schedule = buildSchedule(p.mixingHeights, localHour);
  return schedule ? mixingForecast(schedule, aqi) : null;
}

export function hasColdNights(p: LivePayload): boolean {
  const feels = (p.hourlyFeelsLike ?? []).filter((v): v is number => v != null);
  return feels.length === 0 || Math.min(...feels) <= COLD_NIGHT_C;
}

/** Heat leads the headline only while the air itself is not the bigger danger. */
export function isHeatHeadline(p: LivePayload, aqi: number): boolean {
  const { temp, feelsLike } = p.atmosphere;
  return aqi <= HEAT_HEADLINE_MAX_AQI && isExtremeHeat(temp, feelsLike ?? temp);
}
