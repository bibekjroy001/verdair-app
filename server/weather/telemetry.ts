import { getRoutineAdvice } from '../../shared/advice/airQualityAdvice.ts';
import { calculateOverallAqi } from '../../shared/air/cpcbAqi.ts';
import { AQI, isNightHour, isWindowWeather } from '../../shared/air/thresholds.ts';
import { isFoggyNow, fogOutlook, type FogOutlook } from '../../shared/day/fog.ts';
import { buildSchedule, type DaySchedule } from '../../shared/day/mixingWindows.ts';
import { chooseRegime, plantStateFor } from '../../shared/plant/plantRegime.ts';
import type { PlantStatePayload } from '../../shared/types.ts';
import { getCached, setCache } from '../platform/cache.ts';
import { config } from '../platform/config.ts';
import { upstreamBudgetSpent } from '../platform/limits.ts';
import { roundCoord } from '../platform/validate.ts';
import { getInsight } from '../services/insight.ts';
import { fetchReadings, UpstreamError, type Readings } from '../services/openMeteo.ts';
import { impactLedger, indoorHacks } from './advice.ts';
import { applyInsight, applyRuleAdvice, insightFacts } from './advicePipeline.ts';
import { buildDisplay } from './display.ts';
import type { BasePayload, Telemetry } from './telemetryTypes.ts';

export { UpstreamError };

const CACHE_MS = 15 * 60 * 1000;
/** Used when the AI could have answered but did not, so the next visitor tries again soon. */
const RETRY_AI_MS = 2 * 60 * 1000;

/** Bump this when the payload shape changes, so a new deployment never serves older cached shapes. */
const PAYLOAD_VERSION = 7;

interface WindowFlags {
  isTrap: boolean;
  isSolarWindow: boolean;
}

/** Whether this hour traps smoke near the ground, and whether it is a clean midday window to open the windows. */
function windowFlags(
  readings: Readings,
  aqi: number,
  schedule: DaySchedule | null,
  fog: FogOutlook | null,
): WindowFlags {
  const nowSlot = schedule?.slots[readings.localHour];
  if (!nowSlot) return { isTrap: false, isSolarWindow: false };
  // A clean midday window needs air no worse than "poor" and weather mild enough to open a window.
  const isMildAndClear = isWindowWeather(readings.temp) && !isFoggyNow(fog, readings.visibilityM);
  return {
    isTrap: nowSlot.trap && aqi > AQI.FINE,
    isSolarWindow: nowSlot.best && aqi <= AQI.POOR && isMildAndClear,
  };
}

function plantScene(readings: Readings, aqi: number, isTrap: boolean): PlantStatePayload {
  const { pm25, temp, feelsLike, localHour } = readings;
  const regime = chooseRegime({
    aqi,
    pm25,
    temp,
    feelsLike,
    precip: readings.precip,
    dust: readings.dust,
    visibilityM: readings.visibilityM,
    kind: readings.weather.kind,
    isTrap,
    localHour,
  });
  return plantStateFor(regime, { aqi, localHour, temp });
}

function atmosphereOf(readings: Readings): BasePayload['atmosphere'] {
  return {
    pm25: readings.pm25,
    pm10: readings.pm10,
    no2: readings.no2,
    coMg: readings.coMg,
    temp: readings.temp,
    humidity: readings.humidity,
    windSpeed: readings.windSpeed,
    precip: readings.precip,
    localHour: readings.localHour,
    condition: readings.weather.label,
    visibilityM: readings.visibilityM,
    observedAt: readings.observedAt,
    feelsLike: readings.feelsLike,
  };
}

function routineFor(aqi: number, localHour: number, flags: WindowFlags, schedule: DaySchedule | null) {
  return getRoutineAdvice({
    aqi,
    ...flags,
    isNight: isNightHour(localHour),
    bestWindow: schedule?.bestWindow,
    worstWindow: schedule?.worstWindow,
  });
}

/** Everything that can be worked out from the readings alone, with no AI involved. */
function buildPayload(readings: Readings): BasePayload {
  const { pm25, pm10, no2, coMg, localHour } = readings;
  const aqi = calculateOverallAqi({ pm25, pm10, no2, co: coMg }).aqi;
  const fog = fogOutlook(readings.hourlyVisibility, readings.hourlyWeatherCode, localHour);
  const schedule = buildSchedule(readings.mixingHeights, localHour);
  const flags = windowFlags(readings, aqi, schedule, fog);

  return {
    atmosphere: atmosphereOf(readings),
    mixingHeights: readings.mixingHeights,
    hourlyFeelsLike: readings.hourlyFeelsLike,
    fog,
    cpcbAqi: aqi,
    ...flags,
    plantState: plantScene(readings, aqi, flags.isTrap),
    insightSource: 'rules',
    recommendations: {
      routine: routineFor(aqi, localHour, flags, schedule),
      indoorHacks: indoorHacks(aqi),
      impactLedger: impactLedger(pm25),
    },
  };
}

/** True when an AI reply is missing although it was wanted, or was never asked for, so the cache entry should be short. */
const shouldRetryAiSoon = (hasInsight: boolean, withAi: boolean): boolean =>
  !hasInsight && (!withAi || Boolean(config.geminiKey || config.anthropicKey));

/** Live conditions for a place. Coordinates are rounded to about 1 km so nearby requests share a cache entry. */
export async function fetchTelemetry(rawLat: number, rawLon: number, withAi = true): Promise<Telemetry> {
  const lat = roundCoord(rawLat);
  const lon = roundCoord(rawLon);
  const cacheKey = `wx:${PAYLOAD_VERSION}:${lat}:${lon}`;
  const cached = getCached<Telemetry>(cacheKey);
  if (cached) return cached;
  if (await upstreamBudgetSpent()) throw new UpstreamError('hourly upstream budget spent');

  const readings = await fetchReadings(lat, lon);
  const payload = buildPayload(readings);
  const isHeat = applyRuleAdvice(payload, readings);

  const insight = withAi ? await getInsight(insightFacts(payload, readings)) : null;
  if (insight) applyInsight(payload, insight, isHeat);

  const telemetry: Telemetry = { ...payload, display: buildDisplay(payload, lat, lon) };
  setCache(cacheKey, telemetry, shouldRetryAiSoon(Boolean(insight), withAi) ? RETRY_AI_MS : CACHE_MS);
  return telemetry;
}
