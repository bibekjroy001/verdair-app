import { ALL_DAY_SAFE } from '../../shared/advice/airQualityAdvice.ts';
import { mergeInsight, type Insight, type InsightFacts } from '../../shared/advice/insightSchema.ts';
import { AQI } from '../../shared/air/thresholds.ts';
import { isFoggyNow } from '../../shared/day/fog.ts';
import { buildHeatDay, isExtremeHeat } from '../../shared/day/heat.ts';
import type { InsightResult } from '../services/insight.ts';
import type { Readings } from '../services/openMeteo.ts';
import { heatRoutine } from './advice.ts';
import type { BasePayload } from './telemetryTypes.ts';

/** Heat advice only takes over while the air itself is not the bigger problem. */
const HEAT_ADVICE_MAX_AQI = AQI.POOR;

const isHeatAdvice = (readings: Readings, aqi: number): boolean =>
  isExtremeHeat(readings.temp, readings.feelsLike) && aqi <= HEAT_ADVICE_MAX_AQI;

/** Moderate or worse fog becomes the day's worst time, and a clean-air day waits for the fog to clear. */
function applyFogAdvice({ fog, recommendations }: BasePayload): void {
  if (!fog || fog.level === 'shallow') return;
  const { routine } = recommendations;
  routine.worstWindowLabel = `${fog.span} (fog)`;
  if (routine.safeWindowLabel === ALL_DAY_SAFE) routine.safeWindowLabel = 'After the fog clears';
}

/** Swaps in the heat advice when it applies, then adds the fog advice. Returns true if heat advice was used. */
export function applyRuleAdvice(payload: BasePayload, readings: Readings): boolean {
  const isHeat = isHeatAdvice(readings, payload.cpcbAqi);
  if (isHeat) {
    const heatDay = buildHeatDay(readings.hourlyFeelsLike, readings.localHour);
    payload.recommendations.routine = heatRoutine(readings.feelsLike, heatDay);
  }
  applyFogAdvice(payload);
  return isHeat;
}

/** The numbers the AI is given to write its sentences from. */
export function insightFacts(payload: BasePayload, readings: Readings): InsightFacts {
  return {
    aqi: payload.cpcbAqi,
    pm25: readings.pm25,
    pm10: readings.pm10,
    no2: readings.no2,
    temp: readings.temp,
    humidity: readings.humidity,
    windSpeed: readings.windSpeed,
    precip: readings.precip,
    localHour: readings.localHour,
    isTrap: payload.isTrap,
    isSolarWindow: payload.isSolarWindow,
    regime: payload.plantState.regimeName,
    condition: readings.weather.label,
  };
}

/** The AI's wording, checked against the rule-based text it may replace. */
function mergedWords(payload: BasePayload, insight: Insight) {
  const { atmosphere, plantState, recommendations } = payload;
  return mergeInsight(insight, {
    aqi: payload.cpcbAqi,
    temp: atmosphere.temp,
    fogActive: isFoggyNow(payload.fog, atmosphere.visibilityM),
    extremeHeat: isExtremeHeat(atmosphere.temp, atmosphere.feelsLike),
    sentence: plantState.sentence,
    actionPill: plantState.actionPill,
    headline: recommendations.routine.headline,
    advice: recommendations.routine.walkAdvice,
  });
}

/** Puts the AI's wording on the payload. Extreme-heat advice keeps its own wording, so the AI text never replaces it. */
export function applyInsight(payload: BasePayload, { insight, provider }: InsightResult, isHeat: boolean): void {
  payload.insightSource = provider;
  if (isHeat) return;
  const words = mergedWords(payload, insight);
  payload.plantState = { ...payload.plantState, sentence: words.sentence, actionPill: words.actionPill };
  payload.recommendations.routine = {
    ...payload.recommendations.routine,
    headline: words.headline,
    walkAdvice: words.advice,
  };
}
