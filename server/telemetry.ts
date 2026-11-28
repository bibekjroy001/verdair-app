import { calculateSubIndex } from '../src/utils/cpcbAqi.ts';
import { getRoutineAdvice } from '../src/utils/airQualityAdvice.ts';
import { mergeInsight } from '../src/utils/insightSchema.ts';
import { fogOutlook, type FogOutlook } from '../src/utils/fog.ts';
import { buildHeatDay, isExtremeHeat } from '../src/utils/heat.ts';
import { buildSchedule } from '../src/utils/mixingWindows.ts';
import { chooseRegime, plantStateFor } from '../src/utils/plantRegime.ts';
import { describeWeather } from '../src/utils/weatherCode.ts';
import type { PlantStatePayload } from '../src/types.ts';
import { getInsight } from './insight.ts';

const CACHE_MS = 15 * 60 * 1000;
const RETRY_AI_MS = 2 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4000;
const MAX_CACHE_ENTRIES = 500;

/** Bump when the payload shape changes so a new deployment never serves older cached shapes. */
const PAYLOAD_VERSION = 6;
const HEAT_ADVICE_MAX_AQI = 150;
const HOURS_PER_DAY = 24;

const cache = new Map<string, { data: unknown; expires: number }>();

function getCached<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expires) {
    cache.delete(key);
    return null;
  }
  return hit.data as T;
}

function setCache(key: string, data: unknown, ttlMs: number) {
  if (cache.size > MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { data, expires: Date.now() + ttlMs });
}

type Current = Record<string, number | string | null> | undefined;

interface AirResponse {
  current?: Current;
}

interface WeatherResponse {
  current?: Current;
  hourly?: { boundary_layer_height?: (number | null)[]; apparent_temperature?: (number | null)[]; visibility?: (number | null)[]; weather_code?: (number | null)[] };
  utc_offset_seconds?: number;
}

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
  recommendations: {
    routine: ReturnType<typeof getRoutineAdvice>;
    indoorHacks: { crBoxTargetAch: number; clearanceMinutes: number; dampMopping: string; exhaustTiming: string };
    impactLedger: { pm25SparedUg: number; cigarettesAvoided: number; explanation: string };
  };
}

function heatRoutine(feelsLike: number, day: ReturnType<typeof buildHeatDay>): Telemetry['recommendations']['routine'] {
  return {
    headline: `Extreme heat. It feels like ${Math.round(feelsLike)}\u00B0C.`,
    walkAdvice: `Avoid the sun ${day?.worstWindow ? `between ${day.worstWindow}` : 'in the afternoon'}. Keep curtains drawn, drink water often and rest in the shade.`,
    safeWindowLabel: day?.saferWindow ?? 'Early morning or evening',
    trapWindowLabel: day?.worstWindow ?? 'Afternoon',
  };
}

export class UpstreamError extends Error {}

const num = (cur: Current, key: string): number => {
  const v = cur?.[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new UpstreamError(`Open-Meteo returned no ${key}`);
  return v;
};

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new UpstreamError(`Open-Meteo ${res.status}`);
  return (await res.json()) as T;
}

/** Live conditions for a place, all from Open-Meteo. Throws UpstreamError rather than inventing readings. */
export async function fetchTelemetry(lat: number, lon: number, withAi = true): Promise<Telemetry> {
  const cacheKey = `wx:${PAYLOAD_VERSION}:${lat.toFixed(2)}:${lon.toFixed(2)}`;
  const cached = getCached<Telemetry>(cacheKey);
  if (cached) return cached;

  const [air, wx] = await Promise.all([
    getJson<AirResponse>(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,dust&timezone=auto`),
    getJson<WeatherResponse>(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation,weather_code,visibility&hourly=boundary_layer_height,apparent_temperature,visibility,weather_code&forecast_days=2&timezone=auto`),
  ]);

  const pm25 = num(air.current, 'pm2_5');
  const pm10 = num(air.current, 'pm10');
  const no2 = num(air.current, 'nitrogen_dioxide');
  const coMg = Number((num(air.current, 'carbon_monoxide') / 1000).toFixed(2));
  const dust = Number(air.current?.dust ?? 0);
  const temp = num(wx.current, 'temperature_2m');
  const feelsLike = Number(wx.current?.apparent_temperature ?? temp);
  const humidity = num(wx.current, 'relative_humidity_2m');
  const windSpeed = num(wx.current, 'wind_speed_10m');
  const precip = num(wx.current, 'precipitation');
  const weather = describeWeather(Number(wx.current?.weather_code));
  const visibilityM = wx.current?.visibility == null ? null : Number(wx.current.visibility);
  const observedAt = String(wx.current?.time ?? '');

  const cpcbAqi = Math.max(
    calculateSubIndex(pm25, 'pm25'),
    calculateSubIndex(pm10, 'pm10'),
    calculateSubIndex(no2, 'no2'),
    calculateSubIndex(coMg, 'co'),
  );

  const localHour = (new Date().getUTCHours() + Math.round((wx.utc_offset_seconds ?? 0) / 3600) + 24) % 24;
  const mixingHeights = (wx.hourly?.boundary_layer_height ?? []).slice(0, HOURS_PER_DAY);
  const hourlyFeelsLike = (wx.hourly?.apparent_temperature ?? []).slice(0, HOURS_PER_DAY);
  const fog = fogOutlook(wx.hourly?.visibility ?? [], wx.hourly?.weather_code ?? [], localHour);
  const schedule = buildSchedule(mixingHeights, localHour);
  const nowSlot = schedule?.slots[localHour];
  const isTrap = nowSlot ? nowSlot.trap && cpcbAqi > 100 : false;
  const isSolarWindow = nowSlot ? nowSlot.best && cpcbAqi < 180 : false;
  const isNight = localHour >= 20 || localHour < 6;

  const regime = chooseRegime({ aqi: cpcbAqi, pm25, temp, feelsLike, precip, dust, visibilityM, kind: weather.kind, isTrap, localHour });
  const plantState = plantStateFor(regime, { aqi: cpcbAqi, localHour });

  const payload: Telemetry = {
    atmosphere: { pm25, pm10, no2, coMg, temp, humidity, windSpeed, precip, localHour, condition: weather.label, visibilityM, observedAt, feelsLike },
    mixingHeights,
    hourlyFeelsLike,
    fog,
    cpcbAqi,
    isTrap,
    isSolarWindow,
    plantState,
    insightSource: 'rules',
    recommendations: {
      routine: getRoutineAdvice({ aqi: cpcbAqi, isTrap, isSolarWindow, isNight, bestWindow: schedule?.bestWindow, worstWindow: schedule?.worstWindow }),
      indoorHacks: {
        crBoxTargetAch: Math.max(2.5, Math.min(6.5, cpcbAqi / 50)),
        clearanceMinutes: Math.round(26 * (150 / Math.max(80, cpcbAqi))),
        dampMopping: cpcbAqi <= 50 ? 'Normal cleaning; outdoor air quality is excellent.' : 'Wipe floors with wet microfiber; avoid dry brooms that resuspend ash.',
        exhaustTiming: 'Run kitchen fan 1 min before lighting stove to cut NO2 spike.',
      },
      impactLedger: {
        pm25SparedUg: Math.round(pm25 * 1.8 * 0.95),
        cigarettesAvoided: Number(((pm25 / 22) * 0.4).toFixed(2)),
        explanation: 'Calculated using personal inhaled mass and Berkeley Earth clinical cigarette equivalent.',
      },
    },
  };

  const heat = isExtremeHeat(temp, feelsLike) && cpcbAqi <= HEAT_ADVICE_MAX_AQI;
  const heatDay = buildHeatDay(hourlyFeelsLike, localHour);
  if (heat) payload.recommendations.routine = heatRoutine(feelsLike, heatDay);

  if (fog && fog.level !== 'shallow') {
    const r = payload.recommendations.routine;
    r.trapWindowLabel = `${fog.span} (fog)`;
    if (r.safeWindowLabel === 'All Day Safe') r.safeWindowLabel = 'After the fog clears';
  }

  const ai = withAi ? await getInsight({
    aqi: cpcbAqi, pm25, pm10, no2, temp, humidity, windSpeed, precip, localHour, isTrap, isSolarWindow, regime: plantState.regimeName, condition: weather.label,
  }) : null;
  if (ai) {
    const t = mergeInsight(ai.insight, { aqi: cpcbAqi, actionPill: plantState.actionPill });
    payload.plantState = { ...plantState, sentence: heat ? plantState.sentence : t.sentence, actionPill: heat ? plantState.actionPill : t.actionPill };
    if (!heat) payload.recommendations.routine = { ...payload.recommendations.routine, headline: t.headline, walkAdvice: t.advice };
    payload.insightSource = ai.provider;
  }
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
