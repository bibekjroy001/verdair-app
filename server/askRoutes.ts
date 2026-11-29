import type { AskResult } from './assistant/ask.ts';
import { buildAskFacts } from './assistant/askFacts.ts';
import { runAssistant } from './assistant/assistant.ts';
import { nearbySummary, submitReport } from './community/community.ts';
import { AiQueueFullError } from './platform/aiGate.ts';
import { isBlockedBot } from './platform/botGuard.ts';
import { errorMessage } from './platform/errors.ts';
import { readBody, sendJson, type RouteContext } from './platform/http.ts';
import { dailyAiBudgetSpent, tooManyRequests } from './platform/limits.ts';
import { audioType, isBase64, MAX_AUDIO_CHARS, readCoords, toCoord } from './platform/validate.ts';
import { speechConfigured, synthesize, transcribe } from './services/speech.ts';

const REPORT_RETRY_SECONDS = 3600;
const EMPTY_QUESTION = 'Please type a question.';
const NOT_HUMAN = 'Could not verify that you are human. Please reload the page and try again.';

/** BotID screens automated clients on top of the Turnstile pass that app.ts already required. */
const failsHumanCheck = (req: RouteContext['req']): Promise<boolean> => isBlockedBot(req);

interface Refusal {
  status: number;
  error: string;
}

/** Checks for a bot, then the visitor's own limit. Returns why the request is refused, or null. */
async function findRefusal({ req, ip }: RouteContext): Promise<Refusal | null> {
  if (await failsHumanCheck(req)) return { status: 403, error: NOT_HUMAN };
  if (await tooManyRequests('ai', ip))
    return { status: 429, error: 'Too many questions. Please try again in a minute.' };
  return null;
}

interface Clip {
  audio: string;
  mime: string;
}

/** Checks the recording in the body. If it is unusable, it sends the error reply and returns null. */
function readClip({ res }: RouteContext, body: Record<string, unknown>): Clip | null {
  const mime = audioType(body.mime);
  const audio = typeof body.audio === 'string' ? body.audio : '';
  if (audio && mime && audio.length <= MAX_AUDIO_CHARS && isBase64(audio)) return { audio, mime };
  sendJson(res, 400, { error: 'That recording could not be used. Please try again.' });
  return null;
}

/** Turns a checked recording into text. If it cannot, it sends the error reply and returns null. */
async function transcribeClip({ res }: RouteContext, clip: Clip): Promise<string | null> {
  try {
    const text = await transcribe(clip.audio, clip.mime);
    if (!text) sendJson(res, 422, { error: "I didn't catch that. Tap the plant and try again." });
    return text || null;
  } catch (err) {
    console.warn('[voice] transcribe failed:', errorMessage(err));
    if (err instanceof AiQueueFullError)
      sendJson(res, 429, { error: 'The assistant is busy right now. Please try again in a minute.' });
    else sendJson(res, 502, { error: 'I could not process your voice. Please try again.' });
    return null;
  }
}

/** Typed questions (/api/ask) and spoken ones (/api/voice) share one flow. */
type Channel = 'typed' | 'voice';

interface Question {
  text: string;
  lat: number;
  lon: number;
}

/** Junk (a bad place, an empty question, an unusable recording) must not use up the shared daily budget. */
async function dailyBudgetIsSpent({ res }: RouteContext): Promise<boolean> {
  if (!(await dailyAiBudgetSpent())) return false;
  sendJson(res, 429, { error: 'The demo has reached its daily question limit. Please try again tomorrow.' });
  return true;
}

/** A typed question that is not a string (an object, array or number) counts as missing, not as "[object Object]". */
function readTyped({ res }: RouteContext, body: Record<string, unknown>): string | null {
  const text = typeof body.question === 'string' ? body.question : '';
  if (text) return text;
  sendJson(res, 400, { error: EMPTY_QUESTION });
  return null;
}

/** Checks the place and the input, then the daily budget, then gets the question text. A bad step sends its reply and returns null. */
async function readQuestion(
  context: RouteContext,
  body: Record<string, unknown>,
  channel: Channel,
): Promise<Question | null> {
  const point = readCoords(body.lat, body.lon);
  if (!point) {
    sendJson(context.res, 400, { error: 'Pick a city and try again.' });
    return null;
  }
  const input = channel === 'voice' ? readClip(context, body) : readTyped(context, body);
  if (!input || (await dailyBudgetIsSpent(context))) return null;
  const text = typeof input === 'string' ? input : await transcribeClip(context, input);
  return text ? { text, ...point } : null;
}

async function voiceReply(result: AskResult, transcript: string, isLowData: boolean) {
  return {
    transcript,
    answer: result.answer,
    verdict: result.verdict,
    remember: result.remember,
    audio: isLowData ? null : await synthesize(result.answer),
  };
}

/** Spoken questions send no profile or language, so the assistant works them out from the words. */
async function askAssistant({ ip }: RouteContext, body: Record<string, unknown>, asked: Question, isSpoken: boolean) {
  return runAssistant({
    question: asked.text,
    profile: isSpoken ? undefined : body.profile,
    language: isSpoken ? undefined : body.language,
    lifestyle: body.lifestyle,
    simple: body.simple === true,
    lat: asked.lat,
    lon: asked.lon,
    facts: await buildAskFacts(body.name, asked.lat, asked.lon),
    ip,
  });
}

async function handleQuestion(context: RouteContext, channel: Channel) {
  const { req, res } = context;
  const isSpoken = channel === 'voice';
  const refusal = await findRefusal(context);
  if (refusal) return sendJson(res, refusal.status, { error: refusal.error });
  if (isSpoken && !speechConfigured()) return sendJson(res, 503, { error: 'Voice is not set up on this server yet.' });
  const body = await readBody(req, res);
  if (!body) return;
  const asked = await readQuestion(context, body, channel);
  if (!asked) return;

  const result = await askAssistant(context, body, asked, isSpoken);
  if ('error' in result) return sendJson(res, 400, { error: result.error });
  if (!isSpoken) return sendJson(res, 200, result);
  return sendJson(res, 200, await voiceReply(result, asked.text, body.lowData === true));
}

export const handleAsk = (context: RouteContext) => handleQuestion(context, 'typed');
export const handleVoice = (context: RouteContext) => handleQuestion(context, 'voice');

export async function handleReport({ req, res, ip }: RouteContext) {
  if (await failsHumanCheck(req)) return sendJson(res, 403, { error: NOT_HUMAN });
  const body = await readBody(req, res);
  if (!body) return;
  // We do not use readCoords here: submitReport must name a bad category before a bad place.
  const lat = toCoord(body.lat);
  const lon = toCoord(body.lon);
  const saved = await submitReport(body.category, lat, lon, ip);
  if (!saved.ok)
    return sendJson(res, saved.status, { error: saved.error }, { retryAfterSeconds: REPORT_RETRY_SECONDS });
  return sendJson(res, 200, { ok: true, summary: await nearbySummary(lat, lon) });
}
