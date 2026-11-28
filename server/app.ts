import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleQuestion, handleReport } from './askRoutes.ts';
import { nearbySummary } from './community.ts';
import { DEFAULT_PLACE, resolvePlace, searchPlaces } from './geo.ts';
import { clientIp, readBody, sendJson, sendPreflight, type RouteContext } from './http.ts';
import { insightAllowed, tooManyRequests } from './limits.ts';
import { fetchTelemetry, UpstreamError } from './telemetry.ts';
import { validCoords } from './validate.ts';

const SEARCH_CACHE_S = 3600;
const WEATHER_CACHE_S = 60;
const MAX_NAME_CHARS = 80;

type Handler = (ctx: RouteContext) => Promise<void>;

const tooMany = (res: ServerResponse, what: string) => sendJson(res, 429, { error: `Too many ${what}. Please try again in a minute.` });

async function handleSearch({ res, query, ip }: RouteContext) {
  if (await tooManyRequests('search', ip)) return tooMany(res, 'searches');
  return sendJson(res, 200, { results: await searchPlaces(query.get('q') ?? '') }, SEARCH_CACHE_S);
}

async function handleResolve({ req, res, ip }: RouteContext) {
  if (await tooManyRequests('search', ip)) return tooMany(res, 'requests');
  const body = await readBody(req, res);
  if (!body) return;
  return sendJson(res, 200, { location: await resolvePlace(body, ip) });
}

async function handleWeather({ res, query, ip }: RouteContext) {
  if (await tooManyRequests('weather', ip)) return tooMany(res, 'requests');
  const lat = Number(query.get('lat') ?? DEFAULT_PLACE.lat);
  const lon = Number(query.get('lon') ?? DEFAULT_PLACE.lon);
  if (!validCoords(lat, lon)) return sendJson(res, 400, { error: 'Invalid coordinates.' });
  const name = (query.get('name') || 'Active Airshed').slice(0, MAX_NAME_CHARS);
  const telemetry = await fetchTelemetry(lat, lon, await insightAllowed(ip));
  return sendJson(res, 200, { location: { name, lat, lon }, ...telemetry }, WEATHER_CACHE_S);
}

async function handleNearby({ res, query, ip }: RouteContext) {
  if (await tooManyRequests('nearby', ip)) return tooMany(res, 'requests');
  const lat = Number(query.get('lat'));
  const lon = Number(query.get('lon'));
  if (!validCoords(lat, lon)) return sendJson(res, 400, { error: 'Pick a city first.' });
  return sendJson(res, 200, await nearbySummary(lat, lon));
}

interface Route {
  post: boolean;
  run: Handler;
}

const ROUTES = new Map<string, Route>(Object.entries({
  '/api/location/search': { post: false, run: handleSearch },
  '/api/location/resolve': { post: true, run: handleResolve },
  '/api/weather/live': { post: false, run: handleWeather },
  '/api/community/nearby': { post: false, run: handleNearby },
  '/api/ask': { post: true, run: (ctx) => handleQuestion(ctx, false) },
  '/api/voice': { post: true, run: (ctx) => handleQuestion(ctx, true) },
  '/api/community/report': { post: true, run: handleReport },
}));

const METHODS = new Set(['GET', 'HEAD', 'POST']);

function reportFailure(res: ServerResponse, err: unknown) {
  if (err instanceof UpstreamError) console.warn('[upstream]', err.message);
  if (res.headersSent) return res.end();
  if (err instanceof UpstreamError) return sendJson(res, 502, { error: 'Live air data is temporarily unavailable. Please try again.' });
  return sendJson(res, 500, { error: 'Internal Server Error' });
}

export async function handleRequest(req: IncomingMessage, res: ServerResponse) {
  try {
    if (req.method === 'OPTIONS') return sendPreflight(res);
    if (!METHODS.has(req.method ?? '')) return sendJson(res, 405, { error: 'Method Not Allowed' });

    const url = new URL(req.url || '/', 'http://localhost');
    const route = ROUTES.get(url.pathname);
    if (!route || route.post !== (req.method === 'POST')) return sendJson(res, 404, { error: 'Not Found' });

    await route.run({ req, res, query: url.searchParams, ip: clientIp(req) });
  } catch (err) {
    reportFailure(res, err);
  }
}
