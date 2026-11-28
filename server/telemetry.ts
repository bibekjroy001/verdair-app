import { calculateOverallAqi } from '../src/utils/cpcbAqi.ts';
import { getRoutineAdvice } from '../src/utils/airQualityAdvice.ts';
import { mergeInsight } from '../src/utils/insightSchema.ts';
import { fogOutlook, type FogOutlook } from '../src/utils/fog.ts';
import { buildHeatDay, isExtremeHeat } from '../src/utils/heat.ts';
import { buildSchedule } from '../src/utils/mixingWindows.ts';
import { chooseRegime, plantStateFor } from '../src/utils/plantRegime.ts';
import type { PlantStatePayload } from '../src/types.ts';
import { heatRoutine, impactLedger, indoorHacks, type Recommendations } from './advice.ts';
import { getCached, setCache } from './cache.ts';
import { getInsight } from './insight.ts';
import { upstreamBudgetSpent } from './limits.ts';
import { fetchReadings, UpstreamError, type Readings } from './openMeteo.ts';

export { UpstreamError };

const CACHE_MS = 15 * 60 * 1000;
const RETRY_AI_MS = 2 * 60 * 1000;

/** Bump when the payload shape changes so a new deployment never serves older cached shapes. */
const PAYLOAD_VERSION = 6;
const HEAT_ADVICE_MAX_AQI = 150;

export interface Telemetry {
  atmosphere: {
    pm25: number; pm10: number; no2: number; coMg: number; temp: number;
    humidity: number; windSpeed: number; precip: number; localHour: number;
    condition: string; visibilityM: number | null; observedAt: string; feelsLike: number;
  };
  mixingHeights: (number | null)[];
  hourlyFeelsLike: (number | null)[];
  fog: FogOutlook | null;
  cpcbAqi: number;
  isTrap: boolean;
  isSolarWindow: boolean;
  plantState: PlantStatePayload;
  insightSource: string;
  recommendations: Recommendations;
}

const isNightHour = (hour: number) => hour >= 20 || hour < 6;

/** Everything that can be computed from the readings alone, with no AI involved. */
function buildPayload(r: Readings): Telemetry {
  const { pm25, pm10, no2, coMg, temp, feelsLike, localHour } = r;
  const cpcbAqi = calculateOverallAqi({ pm25, pm10, no2, co: coMg }).aqi;
  const fog = fogOutlook(r.hourlyVisibility, r.hourlyWeatherCode, localHour);
  const schedule = buildSchedule(r.mixingHeights, localHour);
  const nowSlot = schedule?.slots[localHour];
  const isTrap = nowSlot ? nowSlot.trap && cpcbAqi > 100 : false;
  const isSolarWindow = nowSlot ? nowSlot.best && cpcbAqi < 180 : false;

  const regime = chooseRegime({ aqi: cpcbAqi, pm25, temp, feelsLike, precip: r.precip, dust: r.dust, visibilityM: r.visibilityM, kind: r.weather.kind, isTrap, localHour });
  const routine = getRoutineAdvice({ aqi: cpcbAqi, isTrap, isSolarWindow, isNight: isNightHour(localHour), bestWindow: schedule?.bestWindow, worstWindow: schedule?.worstWindow });

  return {
    atmosphere: { pm25, pm10, no2, coMg, temp, humidity: r.humidity, windSpeed: r.windSpeed, precip: r.precip, localHour, condition: r.weather.label, visibilityM: r.visibilityM, observedAt: r.observedAt, feelsLike },
    mixingHeights: r.mixingHeights,
    hourlyFeelsLike: r.hourlyFeelsLike,
    fog,
    cpcbAqi,
    isTrap,
    isSolarWindow,
    plantState: plantStateFor(regime, { aqi: cpcbAqi, localHour }),
    insightSource: 'rules',
    recommendations: { routine, indoorHacks: indoorHacks(cpcbAqi), impactLedger: impactLedger(pm25) },
  };
}

function applyHeatAndFog(payload: Telemetry, r: Readings): boolean {
  const heat = isExtremeHeat(r.temp, r.feelsLike) && payload.cpcbAqi <= HEAT_ADVICE_MAX_AQI;
  if (heat) payload.recommendations.routine = heatRoutine(r.feelsLike, buildHeatDay(r.hourlyFeelsLike, r.localHour));

  const { fog } = payload;
  if (fog && fog.level !== 'shallow') {
    const routine = payload.recommendations.routine;
    routine.trapWindowLabel = `${fog.span} (fog)`;
    if (routine.safeWindowLabel === 'All Day Safe') routine.safeWindowLabel = 'After the fog clears';
  }
  return heat;
}

/** Asks the AI to word the advice. Extreme heat keeps its own wording, which an AI sentence must not replace. */
async function applyInsight(payload: Telemetry, r: Readings, heat: boolean) {
  const { cpcbAqi, plantState } = payload;
  const ai = await getInsight({
    aqi: cpcbAqi, pm25: r.pm25, pm10: r.pm10, no2: r.no2, temp: r.temp, humidity: r.humidity, windSpeed: r.windSpeed, precip: r.precip,
    localHour: r.localHour, isTrap: payload.isTrap, isSolarWindow: payload.isSolarWindow, regime: plantState.regimeName, condition: r.weather.label,
  });
  if (!ai) return null;

  const words = mergeInsight(ai.insight, { aqi: cpcbAqi, actionPill: plantState.actionPill });
  payload.insightSource = ai.provider;
  if (heat) return ai;
  payload.plantState = { ...plantState, sentence: words.sentence, actionPill: words.actionPill };
  payload.recommendations.routine = { ...payload.recommendations.routine, headline: words.headline, walkAdvice: words.advice };
  return ai;
}

/** Live conditions for a place. Coordinates are rounded to about 1 km so nearby requests share a cache entry. */
export async function fetchTelemetry(rawLat: number, rawLon: number, withAi = true): Promise<Telemetry> {
  const lat = Math.round(rawLat * 100) / 100;
  const lon = Math.round(rawLon * 100) / 100;
  const cacheKey = `wx:${PAYLOAD_VERSION}:${lat}:${lon}`;
  const cached = getCached<Telemetry>(cacheKey);
  if (cached) return cached;
  if (await upstreamBudgetSpent()) throw new UpstreamError('hourly upstream budget spent');

  const readings = await fetchReadings(lat, lon);
  const payload = buildPayload(readings);
  const heat = applyHeatAndFog(payload, readings);
  const ai = withAi ? await applyInsight(payload, readings, heat) : null;

  // A short TTL when AI is configured but failed, so the next visitor retries soon.
  const aiMissed = !ai && (!withAi || process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY);
  setCache(cacheKey, payload, aiMissed ? RETRY_AI_MS : CACHE_MS);
  return payload;
}

export async function buildAskFacts(name: unknown, lat: number, lon: number) {
  const t = await fetchTelemetry(lat, lon, false);
  return {
    place: String(name ?? 'this place').replace(/[^\p{L}\p{N} ,.'()-]/gu, '').slice(0, 80) || 'this place',
    aqi: t.cpcbAqi,
    pm25: t.atmosphere.pm25,
    pm10: t.atmosphere.pm10,
    temp: t.atmosphere.temp,
    feelsLike: t.atmosphere.feelsLike,
    humidity: t.atmosphere.humidity,
    windSpeed: t.atmosphere.windSpeed,
    localHour: t.atmosphere.localHour,
    precip: t.atmosphere.precip,
    condition: t.atmosphere.condition,
    fog: t.fog?.label ?? 'none expected in the next 24 hours',
    month: new Date().toLocaleString('en', { month: 'long', timeZone: 'UTC' }),
    bestTime: t.recommendations.routine.safeWindowLabel,
    worstTime: t.recommendations.routine.trapWindowLabel,
  };
}
