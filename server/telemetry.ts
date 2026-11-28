import { calculateSubIndex } from '../src/utils/cpcbAqi.ts';
import { getRoutineAdvice } from '../src/utils/airQualityAdvice.ts';
import { mergeInsight } from '../src/utils/insightSchema.ts';
import { getInsight } from './insight.ts';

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
  if (cache.size > 500) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { data, expires: Date.now() + ttlMs });
}

function resolvePlantTokens(aqi: number, pm25: number, temp: number, isTrap: boolean, humidity: number, precip: number, dust: number, localHour = 12) {
  const isNight = localHour >= 20 || localHour < 6;
  const isRain = precip >= 0.5 || (humidity >= 88 && precip > 0);
  const isFrost = temp <= 1;
  const isSmog = aqi > 150 || pm25 > 90 || isTrap || dust > 100;

  if (isFrost) {
    return {
      droop: 0.25, turgor: 65, sootOpacity: 0.1, wetness: 0.05, frost: 0.85,
      leafColor: '#2d6a4f', windSpeed: 8, regimeName: 'Freezing Frost',
      regimeIndex: 6,
      sentence: isNight ? 'Freezing night air is settling over the city.' : 'Freezing air has frosted my leaves.',
      actionPill: 'Keep rooms warm', moodColor: '#38bdf8'
    };
  }
  if (isRain) {
    return {
      droop: -0.15, turgor: 98, sootOpacity: 0.0, wetness: 0.95, frost: 0.0,
      leafColor: '#1e6b37', windSpeed: 14, regimeName: 'Fresh Rain',
      regimeIndex: 5,
      sentence: 'Rain has washed the dust out of the air. It feels crisp.',
      actionPill: 'Enjoy fresh air', moodColor: '#60a5fa'
    };
  }
  if (aqi > 250 || (isTrap && aqi > 180)) {
    return {
      droop: 0.75, turgor: 35, sootOpacity: 0.72, wetness: 0.0, frost: 0.0,
      leafColor: '#8a6828', windSpeed: 4, regimeName: 'Morning Smog',
      regimeIndex: 0,
      sentence: 'Smoke and dust are stuck close to the ground. My leaves feel heavy and sooty.',
      actionPill: 'Keep windows sealed', moodColor: '#ef4444'
    };
  }
  if (isSmog) {
    return {
      droop: 0.45, turgor: 55, sootOpacity: 0.45, wetness: 0.0, frost: 0.0,
      leafColor: '#7a8532', windSpeed: 6, regimeName: 'Smoky Haze',
      regimeIndex: 3,
      sentence: 'A haze of fine dust is hanging in the air today.',
      actionPill: 'Run air purifier', moodColor: '#f59e0b'
    };
  }
  return {
    droop: -0.18, turgor: 96, sootOpacity: 0.0, wetness: 0.0, frost: 0.0,
    leafColor: '#2ca854', windSpeed: 12, regimeName: 'Clear Breeze',
    regimeIndex: 1,
    sentence: isNight ? 'The night air is clean and calm.' : 'Warm sunshine and clean air. My leaves feel great.',
    actionPill: 'Open a window', moodColor: '#22c55e'
  };
}

export interface Telemetry {
  atmosphere: {
    pm25: number; pm10: number; no2: number; coMg: number; temp: number;
    humidity: number; windSpeed: number; precip: number; localHour: number;
  };
  cpcbAqi: number;
  isTrap: boolean;
  isSolarWindow: boolean;
  plantState: ReturnType<typeof resolvePlantTokens>;
  insightSource: string;
  recommendations: {
    routine: ReturnType<typeof getRoutineAdvice>;
    indoorHacks: { crBoxTargetAch: number; clearanceMinutes: number; dampMopping: string; exhaustTiming: string };
    impactLedger: { pm25SparedUg: number; cigarettesAvoided: number; explanation: string };
  };
}

export async function fetchTelemetry(lat: number, lon: number): Promise<Telemetry> {
  const cacheKey = `wx:${lat.toFixed(2)}:${lon.toFixed(2)}`;
  const cached = getCached<Telemetry>(cacheKey);
  if (cached) return cached;

  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,dust&hourly=pm2_5&timezone=auto`;
  const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation&hourly=boundary_layer_height&timezone=auto`;

  try {
    const [aqRes, wxRes] = await Promise.all([
      fetch(aqUrl, { signal: AbortSignal.timeout(4000) }),
      fetch(wxUrl, { signal: AbortSignal.timeout(4000) })
    ]);
    const aqData = (await aqRes.json()) as { current?: Record<string, number | null> };
    const wxData = (await wxRes.json()) as { current?: Record<string, number | null>; utc_offset_seconds?: number };

    const pm25 = Number(aqData?.current?.pm2_5 ?? 35);
    const pm10 = Number(aqData?.current?.pm10 ?? 60);
    const no2 = Number(aqData?.current?.nitrogen_dioxide ?? 25);
    const coRaw = Number(aqData?.current?.carbon_monoxide ?? 400);
    const coMg = Number((coRaw / 1000).toFixed(2));
    const dust = Number(aqData?.current?.dust ?? 10);

    const temp = Number(wxData?.current?.temperature_2m ?? 22);
    const humidity = Number(wxData?.current?.relative_humidity_2m ?? 50);
    const windSpeed = Number(wxData?.current?.wind_speed_10m ?? 8);
    const precip = Number(wxData?.current?.precipitation ?? 0);

    const sub25 = calculateSubIndex(pm25, 'pm25');
    const sub10 = calculateSubIndex(pm10, 'pm10');
    const subNo2 = calculateSubIndex(no2, 'no2');
    const subCo = calculateSubIndex(coMg, 'co');
    const cpcbAqi = Math.max(sub25, sub10, subNo2, subCo);

    const now = new Date();
    const localHour = (now.getUTCHours() + Math.round((wxData?.utc_offset_seconds ?? 0) / 3600) + 24) % 24;
    const isTrap = localHour >= 6 && localHour <= 10 && windSpeed < 8 && cpcbAqi > 120;
    const isSolarWindow = localHour >= 12 && localHour <= 15 && cpcbAqi < 180;

    const plantState = resolvePlantTokens(cpcbAqi, pm25, temp, isTrap, humidity, precip, dust, localHour);

    const isCleanAir = cpcbAqi <= 50;
    const isNight = localHour >= 20 || localHour < 6;

    const payload: Telemetry = {
      atmosphere: { pm25, pm10, no2, coMg, temp, humidity, windSpeed, precip, localHour },
      cpcbAqi,
      isTrap,
      isSolarWindow,
      plantState,
      insightSource: 'rules',
      recommendations: {
        routine: getRoutineAdvice({ aqi: cpcbAqi, isTrap, isSolarWindow, isNight }),
        indoorHacks: {
          crBoxTargetAch: Math.max(2.5, Math.min(6.5, (cpcbAqi / 50))),
          clearanceMinutes: Math.round(26 * (150 / Math.max(80, cpcbAqi))),
          dampMopping: isCleanAir ? 'Normal cleaning; outdoor air quality is excellent.' : 'Wipe floors with wet microfiber; avoid dry brooms that resuspend ash.',
          exhaustTiming: 'Run kitchen fan 1 min before lighting stove to cut NO2 spike.'
        },
        impactLedger: {
          pm25SparedUg: Math.round(pm25 * 1.8 * 0.95),
          cigarettesAvoided: Number((pm25 / 22 * 0.4).toFixed(2)),
          explanation: 'Calculated using personal inhaled mass and Berkeley Earth clinical cigarette equivalent.'
        }
      }
    };
    const ai = await getInsight({
      aqi: cpcbAqi, pm25, pm10, no2, temp, humidity, windSpeed, precip, localHour, isTrap, isSolarWindow, regime: plantState.regimeName,
    });
    if (ai) {
      const t = mergeInsight(ai.insight, { aqi: cpcbAqi, actionPill: plantState.actionPill });
      payload.plantState = { ...plantState, sentence: t.sentence, actionPill: t.actionPill };
      payload.recommendations.routine = { ...payload.recommendations.routine, headline: t.headline, walkAdvice: t.advice };
      payload.insightSource = ai.provider;
    }
    // A short TTL when AI is configured but failed, so the next visitor retries soon.
    const aiMissed = !ai && (process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY);
    setCache(cacheKey, payload, (aiMissed ? 2 : 15) * 60 * 1000);
    return payload;
  } catch {
    return {
      atmosphere: { pm25: 45, pm10: 75, no2: 30, coMg: 1.1, temp: 21, humidity: 45, windSpeed: 10, precip: 0, localHour: 13 },
      cpcbAqi: 75,
      isTrap: false,
      isSolarWindow: true,
      plantState: resolvePlantTokens(75, 45, 21, false, 45, 0, 10),
      insightSource: 'rules',
      recommendations: {
        routine: getRoutineAdvice({ aqi: 75, isSolarWindow: true }),
        indoorHacks: { crBoxTargetAch: 3.5, clearanceMinutes: 20, dampMopping: 'Normal cleaning routine.', exhaustTiming: 'Use normal ventilation.' },
        impactLedger: { pm25SparedUg: 45, cigarettesAvoided: 0.1, explanation: 'Offline baseline model.' }
      }
    };
  }
}

export async function buildAskFacts(name: unknown, lat: number, lon: number) {
  const t = await fetchTelemetry(lat, lon);
  return {
    place: String(name ?? 'this place').replace(/[^\p{L}\p{N} ,.'()-]/gu, '').slice(0, 80) || 'this place',
    aqi: t.cpcbAqi,
    pm25: t.atmosphere.pm25,
    pm10: t.atmosphere.pm10,
    temp: t.atmosphere.temp,
    humidity: t.atmosphere.humidity,
    windSpeed: t.atmosphere.windSpeed,
    localHour: t.atmosphere.localHour,
    precip: t.atmosphere.precip,
    month: new Date().toLocaleString('en', { month: 'long', timeZone: 'UTC' }),
    bestTime: t.recommendations.routine.safeWindowLabel,
    worstTime: t.recommendations.routine.trapWindowLabel,
  };
}
