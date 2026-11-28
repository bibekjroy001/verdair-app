import type { IncomingMessage, ServerResponse } from 'node:http';
import { parse as parseUrl } from 'node:url';
import { isBlockedBot } from './botGuard.ts';
import { dailyAiBudgetSpent, insightAllowed, tooManyRequests } from './limits.ts';
import { runAssistant } from './assistant.ts';
import { nearbySummary, submitReport } from './community.ts';
import { DEFAULT_PLACE, resolvePlace, searchPlaces } from './geo.ts';
import { clientIp, readObject, sendJson, sendPreflight } from './http.ts';
import { speechConfigured, synthesize, transcribe } from './speech.ts';
import { buildAskFacts, fetchTelemetry, UpstreamError } from './telemetry.ts';

type Body = Record<string, unknown>;

const SEARCH_CACHE_S = 3600;
const WEATHER_CACHE_S = 60;

async function readBody(req: IncomingMessage, res: ServerResponse): Promise<Body | null> {
  try {
    return await readObject(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON' });
    return null;
  }
}

const NOT_HUMAN = { error: 'Could not verify that you are human. Please reload the page and try again.' };

async function handleAsk(req: IncomingMessage, res: ServerResponse, spoken: boolean) {
  if (await isBlockedBot(req)) return sendJson(res, 403, NOT_HUMAN);
  const ip = clientIp(req);
  if (await tooManyRequests('ai', ip)) return sendJson(res, 429, { error: 'Too many questions. Please try again in a minute.' });
  if (await dailyAiBudgetSpent()) return sendJson(res, 429, { error: 'The demo has reached its daily question limit. Please try again tomorrow.' });
  if (spoken && !speechConfigured()) return sendJson(res, 503, { error: 'Voice is not set up on this server yet.' });
  const body = await readBody(req, res);
  if (!body) return;

  const lat = Number(body.lat);
  const lon = Number(body.lon);
  const audio = typeof body.audio === 'string' ? body.audio : '';
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (spoken && !audio)) {
    return sendJson(res, 400, { error: 'Pick a city and try again.' });
  }

  let question = String(body.question ?? '');
  if (spoken) {
    try {
      question = await transcribe(audio, String(body.mime ?? 'audio/webm').split(';')[0]);
    } catch (err) {
      console.warn('[voice] transcribe failed:', err instanceof Error ? err.message : err);
      return sendJson(res, 502, { error: 'I could not process your voice. Please try again.' });
    }
    if (!question) return sendJson(res, 422, { error: "I didn't catch that. Tap the plant and try again." });
  }

  const result = await runAssistant({
    question,
    profile: spoken ? undefined : body.profile,
    language: spoken ? undefined : body.language,
    lifestyle: body.lifestyle,
    lat,
    lon,
    facts: await buildAskFacts(body.name, lat, lon),
    ip,
  });
  if ('error' in result) return sendJson(res, 400, { error: result.error });
  if (!spoken) return sendJson(res, 200, result);
  return sendJson(res, 200, {
    transcript: question,
    answer: result.answer,
    verdict: result.verdict,
    remember: result.remember,
    audio: body.lowData === true ? null : await synthesize(result.answer),
  });
}

async function handleReport(req: IncomingMessage, res: ServerResponse) {
  if (await isBlockedBot(req)) return sendJson(res, 403, NOT_HUMAN);
  const body = await readBody(req, res);
  if (!body) return;
  const lat = Number(body.lat);
  const lon = Number(body.lon);
  const saved = await submitReport(body.category, lat, lon, clientIp(req));
  if (!saved.ok) return sendJson(res, saved.status, { error: saved.error });
  return sendJson(res, 200, { ok: true, summary: await nearbySummary(lat, lon) });
}

export async function handleRequest(req: IncomingMessage, res: ServerResponse) {
  try {
    if (req.method === 'OPTIONS') return sendPreflight(res);
    const { pathname, query } = parseUrl(req.url || '', true);
    const post = req.method === 'POST';

    if (pathname === '/api/location/search') {
      if (await tooManyRequests('search', clientIp(req))) return sendJson(res, 429, { error: 'Too many searches. Please try again in a minute.' });
      return sendJson(res, 200, { results: await searchPlaces(String(query.q ?? '')) }, SEARCH_CACHE_S);
    }

    if (pathname === '/api/location/resolve' && post) {
      if (await tooManyRequests('search', clientIp(req))) return sendJson(res, 429, { error: 'Too many requests. Please try again in a minute.' });
      const body = await readBody(req, res);
      if (!body) return;
      return sendJson(res, 200, { location: await resolvePlace(body, clientIp(req)) });
    }

    if (pathname === '/api/weather/live') {
      if (await tooManyRequests('weather', clientIp(req))) return sendJson(res, 429, { error: 'Too many requests. Please try again in a minute.' });
      const lat = Number(query.lat ?? DEFAULT_PLACE.lat);
      const lon = Number(query.lon ?? DEFAULT_PLACE.lon);
      if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return sendJson(res, 400, { error: 'Invalid coordinates.' });
      const name = String(query.name || 'Active Airshed');
      return sendJson(res, 200, { location: { name, lat, lon }, ...(await fetchTelemetry(lat, lon, await insightAllowed(clientIp(req)))) }, WEATHER_CACHE_S);
    }

    if (pathname === '/api/ask' && post) return await handleAsk(req, res, false);
    if (pathname === '/api/voice' && post) return await handleAsk(req, res, true);

    if (pathname === '/api/community/nearby') {
      const lat = Number(query.lat);
      const lon = Number(query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return sendJson(res, 400, { error: 'Pick a city first.' });
      return sendJson(res, 200, await nearbySummary(lat, lon));
    }
    if (pathname === '/api/community/report' && post) return await handleReport(req, res);

    return sendJson(res, 404, { error: 'Not Found' });
  } catch (err) {
    if (err instanceof UpstreamError) console.warn('[upstream]', err.message);
    if (!res.headersSent) {
      if (err instanceof UpstreamError) sendJson(res, 502, { error: 'Live air data is temporarily unavailable. Please try again.' });
      else sendJson(res, 500, { error: 'Internal Server Error' });
    } else res.end();
  }
}
