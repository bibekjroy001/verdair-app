import type { IncomingMessage, ServerResponse } from 'node:http';
import { parse as parseUrl } from 'node:url';
import { calculateSubIndex } from '../src/utils/cpcbAqi.ts';
import { getRoutineAdvice } from '../src/utils/airQualityAdvice.ts';
import { getInsight } from './insight.ts';
import { rateLimited } from './ask.ts';
import { runAssistant } from './assistant.ts';
import { nearbySummary, submitReport } from './community.ts';
import { speechConfigured, synthesize, transcribe } from './speech.ts';
import { mergeInsight } from '../src/utils/insightSchema.ts';

// Preset metros with calibrated coordinates and profiles
const PRESETS: Record<string, { name: string; country: string; lat: number; lon: number; timezone: string }> = {
  delhi: { name: 'New Delhi', country: 'India', lat: 28.6139, lon: 77.2090, timezone: 'Asia/Kolkata' },
  beijing: { name: 'Beijing', country: 'China', lat: 39.9042, lon: 116.4074, timezone: 'Asia/Shanghai' },
  lahore: { name: 'Lahore', country: 'Pakistan', lat: 31.5497, lon: 74.3436, timezone: 'Asia/Karachi' },
  saltlakecity: { name: 'Salt Lake City', country: 'United States', lat: 40.7608, lon: -111.8910, timezone: 'America/Denver' },
  london: { name: 'London', country: 'United Kingdom', lat: 51.5074, lon: -0.1278, timezone: 'Europe/London' },
  newyork: { name: 'New York', country: 'United States', lat: 40.7128, lon: -74.0060, timezone: 'America/New_York' },
  honolulu: { name: 'Honolulu', country: 'United States', lat: 21.3069, lon: -157.8583, timezone: 'Pacific/Honolulu' },
  zurich: { name: 'Zurich', country: 'Switzerland', lat: 47.3769, lon: 8.5417, timezone: 'Europe/Zurich' },
};

// Simple LRU cache for Open-Meteo & geocoding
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

interface GeoResult {
  id: number;
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

interface Telemetry {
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

async function fetchTelemetry(lat: number, lon: number): Promise<Telemetry> {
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
    const aqData = await aqRes.json();
    const wxData = await wxRes.json();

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

    // Compute CPCB AQI
    const sub25 = calculateSubIndex(pm25, 'pm25');
    const sub10 = calculateSubIndex(pm10, 'pm10');
    const subNo2 = calculateSubIndex(no2, 'no2');
    const subCo = calculateSubIndex(coMg, 'co');
    const cpcbAqi = Math.max(sub25, sub10, subNo2, subCo);

    // Diurnal trap detection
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
    // Fallback model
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

async function buildAskFacts(name: unknown, lat: number, lon: number) {
  const t = await fetchTelemetry(lat, lon);
  return {
    place: String(name ?? 'this place').slice(0, 80),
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

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

/**
 * Vercel's Node runtime may pre-parse the body; local node:http does not.
 * Support both without reading the stream twice.
 */
async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed !== undefined) {
    return typeof preParsed === 'string' && preParsed.length > 0 ? JSON.parse(preParsed) : preParsed;
  }
  let body = '';
  for await (const chunk of req) body += chunk;
  return body ? JSON.parse(body) : {};
}

function clientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return raw?.split(',')[0].trim() || req.socket.remoteAddress || '';
}

export async function handleRequest(req: IncomingMessage, res: ServerResponse) {
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
      return res.end();
    }

    const { pathname, query } = parseUrl(req.url || '', true);

    // 1. Location search / autocomplete
    if (pathname === '/api/location/search') {
      const q = ((query.q as string) || '').trim().toLowerCase();
      if (!q || q.length < 2) return sendJson(res, 200, { results: [] });

      // Check presets first
      const presetMatches = Object.entries(PRESETS)
        .filter(([id, p]) => id.includes(q) || p.name.toLowerCase().includes(q) || p.country.toLowerCase().includes(q))
        .map(([id, p]) => ({ id, name: p.name, country: p.country, lat: p.lat, lon: p.lon, timezone: p.timezone }));

      // Free Open-Meteo geocoding
      try {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
        const osmUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=4&accept-language=en`;
        const [geoData, osmData] = await Promise.all([
          fetch(geoUrl, { signal: AbortSignal.timeout(3000) }).then((r) => r.json()).catch(() => null),
          fetch(osmUrl, { signal: AbortSignal.timeout(3000), headers: { 'User-Agent': 'AeroGuard/1.0 (air quality app)' } })
            .then((r) => r.json()).catch(() => null),
        ]);
        const known = (r: GeoResult & { population?: number; feature_code?: string }) =>
          !!r.population || /^(PPLC|PPLA\d?|ADM\d)$/.test(r.feature_code ?? '');
        const toItem = (r: GeoResult) => ({
          id: `${r.name.toLowerCase()}-${r.id}`,
          name: r.name + (r.admin1 ? `, ${r.admin1}` : ''),
          country: r.country,
          lat: r.latitude,
          lon: r.longitude,
          timezone: r.timezone || 'UTC',
        });
        const geoResults: GeoResult[] = geoData?.results || [];
        const mainMatches = geoResults.filter(known).map(toItem);
        const minorMatches = geoResults.filter((r) => !known(r)).map(toItem);
        const osmMatches = (Array.isArray(osmData) ? osmData : []).map((r: Record<string, any>) => ({
          id: `osm-${r.place_id}`,
          name: r.name + (r.address?.state && r.address.state !== r.name ? `, ${r.address.state}` : ''),
          country: r.address?.country ?? '',
          lat: Number(r.lat),
          lon: Number(r.lon),
          timezone: 'UTC',
        }));
        const rawResults = [...presetMatches, ...mainMatches, ...osmMatches, ...minorMatches];
        // Deduplicate locations within ~20km (0.2 degrees)
        const seen = new Set<string>();
        const deduped = rawResults.filter((r) => {
          const key = `${r.lat.toFixed(1)}:${r.lon.toFixed(1)}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        return sendJson(res, 200, { results: deduped.slice(0, 6) });
      } catch {
        return sendJson(res, 200, { results: presetMatches });
      }
    }

    // 2. Location resolve (IP fallback, GPS coordinates, or presets)
    if (pathname === '/api/location/resolve' && req.method === 'POST') {
      let payload: Record<string, unknown>;
      try {
        const parsed = await readJsonBody(req);
        payload = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON' });
      }

      if (payload.mode === 'gps' && payload.latitude && payload.longitude) {
        return sendJson(res, 200, {
          location: {
            name: (payload.name as string) || 'Current Location',
            lat: Number(payload.latitude),
            lon: Number(payload.longitude),
            timezone: 'auto'
          }
        });
      }

      // IP Geolocation fallback via keyless service
      try {
        const ipRes = await fetch(`https://ipwho.is/${clientIp(req)}`, { signal: AbortSignal.timeout(3000) });
        const ipData = await ipRes.json();
        if (ipData?.success) {
          return sendJson(res, 200, {
            location: {
              name: `${ipData.city}, ${ipData.region || ipData.country}`,
              lat: ipData.latitude,
              lon: ipData.longitude,
              timezone: ipData.timezone?.id || 'UTC'
            }
          });
        }
      } catch { /* fallback to default */ }

      // Default to New Delhi baseline
      return sendJson(res, 200, {
        location: { name: PRESETS.delhi.name, lat: PRESETS.delhi.lat, lon: PRESETS.delhi.lon, timezone: PRESETS.delhi.timezone }
      });
    }

    // 3. Live Weather & Plant State Hydration
    if (pathname === '/api/weather/live') {
      const lat = Number(query.lat ?? PRESETS.delhi.lat);
      const lon = Number(query.lon ?? PRESETS.delhi.lon);
      const locationName = (query.name as string) || 'Active Airshed';

      const data = await fetchTelemetry(lat, lon);
      return sendJson(res, 200, {
        location: { name: locationName, lat, lon },
        ...data
      });
    }

    // 4. Ask the air: grounded Q&A over live telemetry
    if (pathname === '/api/ask' && req.method === 'POST') {
      if (rateLimited(clientIp(req))) return sendJson(res, 429, { error: 'Too many questions. Try again in a minute.' });
      let body: Record<string, unknown>;
      try {
        body = (await readJsonBody(req)) as Record<string, unknown>;
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON' });
      }
      const lat = Number(body.lat);
      const lon = Number(body.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return sendJson(res, 400, { error: 'Pick a city first.' });
      const result = await runAssistant({ question: String(body.question ?? ''), profile: body.profile, language: body.language, lifestyle: body.lifestyle, lat, lon, facts: await buildAskFacts(body.name, lat, lon), ip: clientIp(req) });
      return sendJson(res, 'error' in result ? 400 : 200, result);
    }

    // 5. Voice: audio in, spoken answer out. Everything runs here, not in the browser.
    if (pathname === '/api/voice' && req.method === 'POST') {
      if (rateLimited(clientIp(req))) return sendJson(res, 429, { error: 'Too many questions. Try again in a minute.' });
      if (!speechConfigured()) return sendJson(res, 503, { error: 'Voice is not set up on this server yet.' });
      let body: Record<string, unknown>;
      try {
        body = (await readJsonBody(req)) as Record<string, unknown>;
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON' });
      }
      const lat = Number(body.lat);
      const lon = Number(body.lon);
      const audio = typeof body.audio === 'string' ? body.audio : '';
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !audio) return sendJson(res, 400, { error: 'Pick a city and try again.' });
      const mime = String(body.mime ?? 'audio/webm').split(';')[0];
      let transcript = '';
      try {
        transcript = await transcribe(audio, mime);
      } catch (err) {
        console.warn('[voice] transcribe failed:', err instanceof Error ? err.message : err);
        return sendJson(res, 502, { error: 'I could not process your voice. Please try again.' });
      }
      if (!transcript) return sendJson(res, 422, { error: "I didn't catch that. Tap the plant and try again." });
      const result = await runAssistant({ question: transcript, lifestyle: body.lifestyle, lat, lon, facts: await buildAskFacts(body.name, lat, lon), ip: clientIp(req) });
      if ('error' in result) return sendJson(res, 400, { error: result.error, transcript });
      return sendJson(res, 200, { transcript, answer: result.answer, verdict: result.verdict, remember: result.remember, audio: await synthesize(result.answer) });
    }

    // 6. Community: anonymous, expiring neighbourhood smoke reports
    if (pathname === '/api/community/nearby') {
      const lat = Number(query.lat);
      const lon = Number(query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return sendJson(res, 400, { error: 'Pick a city first.' });
      return sendJson(res, 200, await nearbySummary(lat, lon));
    }
    if (pathname === '/api/community/report' && req.method === 'POST') {
      let body: Record<string, unknown>;
      try {
        body = (await readJsonBody(req)) as Record<string, unknown>;
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON' });
      }
      const saved = await submitReport(body.category, Number(body.lat), Number(body.lon), clientIp(req));
      if (!saved.ok) return sendJson(res, saved.status, { error: saved.error });
      return sendJson(res, 200, { ok: true, summary: await nearbySummary(Number(body.lat), Number(body.lon)) });
    }

    sendJson(res, 404, { error: 'Not Found' });
  } catch {
    if (!res.headersSent) sendJson(res, 500, { error: 'Internal Server Error' });
    else res.end();
  }
}
