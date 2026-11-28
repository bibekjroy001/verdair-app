import { isBlockedBot } from './botGuard.ts';
import { dailyAiBudgetSpent, tooManyRequests } from './limits.ts';
import { runAssistant } from './assistant.ts';
import { nearbySummary, submitReport } from './community.ts';
import { readBody, sendJson, type RouteContext } from './http.ts';
import { speechConfigured, synthesize, transcribe } from './speech.ts';
import { buildAskFacts } from './telemetry.ts';
import { audioType, isBase64, MAX_AUDIO_CHARS, validCoords } from './validate.ts';

const REPORT_RETRY_SECONDS = 3600;
const NOT_HUMAN = 'Could not verify that you are human. Please reload the page and try again.';

interface Refusal {
  status: number;
  error: string;
}

/** Bot check, per-visitor limit and daily budget, in that order. Returns why the request is refused, or null. */
async function refusal({ req, ip }: RouteContext): Promise<Refusal | null> {
  if (await isBlockedBot(req)) return { status: 403, error: NOT_HUMAN };
  if (await tooManyRequests('ai', ip)) return { status: 429, error: 'Too many questions. Please try again in a minute.' };
  if (await dailyAiBudgetSpent()) return { status: 429, error: 'The demo has reached its daily question limit. Please try again tomorrow.' };
  return null;
}

async function transcribeBody(ctx: RouteContext, body: Record<string, unknown>): Promise<string | null> {
  const mime = audioType(body.mime);
  const audio = typeof body.audio === 'string' ? body.audio : '';
  if (!audio || !mime || audio.length > MAX_AUDIO_CHARS || !isBase64(audio)) {
    sendJson(ctx.res, 400, { error: 'That recording could not be used. Please try again.' });
    return null;
  }
  try {
    const text = await transcribe(audio, mime);
    if (!text) sendJson(ctx.res, 422, { error: "I didn't catch that. Tap the plant and try again." });
    return text || null;
  } catch (err) {
    console.warn('[voice] transcribe failed:', err instanceof Error ? err.message : err);
    sendJson(ctx.res, 502, { error: 'I could not process your voice. Please try again.' });
    return null;
  }
}

/** Typed questions (/api/ask) and spoken ones (/api/voice) share one flow. */
export async function handleQuestion(ctx: RouteContext, spoken: boolean) {
  const { req, res, ip } = ctx;
  const refused = await refusal(ctx);
  if (refused) return sendJson(res, refused.status, { error: refused.error });
  if (spoken && !speechConfigured()) return sendJson(res, 503, { error: 'Voice is not set up on this server yet.' });
  const body = await readBody(req, res);
  if (!body) return;

  const lat = Number(body.lat);
  const lon = Number(body.lon);
  if (!validCoords(lat, lon)) return sendJson(res, 400, { error: 'Pick a city and try again.' });

  const question = spoken ? await transcribeBody(ctx, body) : String(body.question ?? '');
  if (question === null) return;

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

export async function handleReport({ req, res, ip }: RouteContext) {
  if (await isBlockedBot(req)) return sendJson(res, 403, { error: NOT_HUMAN });
  const body = await readBody(req, res);
  if (!body) return;
  const lat = Number(body.lat);
  const lon = Number(body.lon);
  const saved = await submitReport(body.category, lat, lon, ip);
  if (!saved.ok) return sendJson(res, saved.status, { error: saved.error }, 0, REPORT_RETRY_SECONDS);
  return sendJson(res, 200, { ok: true, summary: await nearbySummary(lat, lon) });
}
