import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAsk, handleReport, handleVoice } from './askRoutes.ts';
import { nearbySummary } from './community/community.ts';
import { describeNearby } from './community/nearbyView.ts';
import { hasHumanPass } from './platform/humanPass.ts';
import { clientIp, readBody, sendJson, sendPreflight, type RouteContext } from './platform/http.ts';
import { insightAllowed, tooManyRequests } from './platform/limits.ts';
import { hostAllowed } from './platform/site.ts';
import { readCoords } from './platform/validate.ts';
import { DEFAULT_PLACE, resolvePlace, searchPlaces } from './services/geo.ts';
import { handleSessionStatus, handleSessionVerify } from './sessionRoutes.ts';
import { fetchTelemetry, UpstreamError } from './weather/telemetry.ts';

const SEARCH_CACHE_SECONDS = 3600;
const WEATHER_CACHE_SECONDS = 60;
const MAX_NAME_CHARS = 80;

type Handler = (context: RouteContext) => Promise<void>;

const tooMany = (res: ServerResponse, what: string) =>
  sendJson(res, 429, { error: `Too many ${what}. Please try again in a minute.` });

async function handleSearch({ res, query, ip }: RouteContext) {
  if (await tooManyRequests('search', ip)) return tooMany(res, 'searches');
  return sendJson(
    res,
    200,
    { results: await searchPlaces(query.get('q') ?? '') },
    { cacheSeconds: SEARCH_CACHE_SECONDS },
  );
}

async function handleResolve({ req, res, ip }: RouteContext) {
  if (await tooManyRequests('search', ip)) return tooMany(res, 'requests');
  const body = await readBody(req, res);
  if (!body) return;
  // A GPS fix that is sent but unusable is the caller's mistake. We do not fall back to guessing from the IP address.
  if (body.mode === 'gps' && !readCoords(body.latitude, body.longitude))
    return sendJson(res, 400, { error: 'Invalid coordinates.' });
  return sendJson(res, 200, { location: await resolvePlace(body, ip) });
}

async function handleWeather({ res, query, ip }: RouteContext) {
  if (await tooManyRequests('weather', ip)) return tooMany(res, 'requests');
  // No coordinates at all means the default place. A half-given or blank pair is an error, not (0, 0).
  const point = query.has('lat') || query.has('lon') ? readCoords(query.get('lat'), query.get('lon')) : DEFAULT_PLACE;
  if (!point) return sendJson(res, 400, { error: 'Invalid coordinates.' });
  const { lat, lon } = point;
  const name = (query.get('name') || 'Active Airshed').slice(0, MAX_NAME_CHARS);
  const telemetry = await fetchTelemetry(lat, lon, await insightAllowed(ip));
  return sendJson(res, 200, { location: { name, lat, lon }, ...telemetry }, { cacheSeconds: WEATHER_CACHE_SECONDS });
}

async function handleNearby({ res, query, ip }: RouteContext) {
  if (await tooManyRequests('nearby', ip)) return tooMany(res, 'requests');
  const point = readCoords(query.get('lat'), query.get('lon'));
  if (!point) return sendJson(res, 400, { error: 'Pick a city first.' });
  const summary = await nearbySummary(point.lat, point.lon);
  return sendJson(res, 200, { ...summary, ...describeNearby(summary) });
}

interface Route {
  isPost: boolean;
  run: Handler;
  /** Only the human-check routes are open; every other route needs a pass. */
  isOpen?: boolean;
}

const ROUTES = new Map<string, Route>(
  Object.entries({
    '/api/location/search': { isPost: false, run: handleSearch },
    '/api/location/resolve': { isPost: true, run: handleResolve },
    '/api/weather/live': { isPost: false, run: handleWeather },
    '/api/community/nearby': { isPost: false, run: handleNearby },
    '/api/ask': { isPost: true, run: handleAsk },
    '/api/voice': { isPost: true, run: handleVoice },
    '/api/community/report': { isPost: true, run: handleReport },
    '/api/session/status': { isPost: false, run: handleSessionStatus, isOpen: true },
    '/api/session/verify': { isPost: true, run: handleSessionVerify, isOpen: true },
  }),
);

const METHODS = new Set(['GET', 'HEAD', 'POST']);
const WRONG_SITE = 'Verdair only answers on verdair.bibek.co.in.';
const NEEDS_CHECK = 'Please reload the page and complete the human check.';

function reportFailure(res: ServerResponse, error: unknown) {
  if (error instanceof UpstreamError) console.warn('[upstream]', error.message);
  if (res.headersSent) return res.end();
  if (error instanceof UpstreamError)
    return sendJson(res, 502, { error: 'Live air data is temporarily unavailable. Please try again.' });
  return sendJson(res, 500, { error: 'Internal Server Error' });
}

export async function handleRequest(req: IncomingMessage, res: ServerResponse) {
  try {
    if (!hostAllowed(req)) return sendJson(res, 403, { error: WRONG_SITE });
    if (req.method === 'OPTIONS') return sendPreflight(res);
    if (!METHODS.has(req.method ?? '')) return sendJson(res, 405, { error: 'Method Not Allowed' });

    const url = new URL(req.url || '/', 'http://localhost');
    const route = ROUTES.get(url.pathname);
    if (!route || route.isPost !== (req.method === 'POST')) return sendJson(res, 404, { error: 'Not Found' });
    // Checked before any handler runs, so nothing upstream (weather, AI, storage) is touched without a pass.
    if (!route.isOpen && !hasHumanPass(req)) return sendJson(res, 403, { error: NEEDS_CHECK });

    await route.run({ req, res, query: url.searchParams, ip: clientIp(req) });
  } catch (error) {
    reportFailure(res, error);
  }
}
