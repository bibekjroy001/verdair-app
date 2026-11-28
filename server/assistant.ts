import { answerQuestion, type AskFacts, type AskResult } from './ask.ts';
import { nearbySummary, submitReport } from './community.ts';
import { seasonInfo } from '../src/utils/season.ts';

interface AssistantInput {
  question: string;
  profile?: unknown;
  language?: unknown;
  lifestyle?: unknown;
  lat: number;
  lon: number;
  facts: AskFacts;
  ip: string;
}

const looksLikeQuestion = (q: string) => /\?|^\s*(what|how|is|are|can|should|where|who|do|does|why|when|will|any)\b/i.test(q);
const firstSentence = (s: string) => s.split(/(?<=[.!?\u0964])\s+/)[0] ?? s;

const isLatin = (s: string) => !/[^\p{Script=Latin}\p{P}\p{N}\p{Z}\p{S}\s]/u.test(s);

/** One entry point for typed and spoken questions: adds season and neighbourhood context, and files voice reports. */
export async function runAssistant(input: AssistantInput): Promise<AskResult | { error: string }> {
  const { lat, lon } = input;
  const dustEvent = input.facts.pm10 >= 150 && input.facts.pm10 > 3 * input.facts.pm25;
  const result = await answerQuestion(input.question, input.profile, input.language, input.facts, {
    lifestyle: input.lifestyle,
    season: dustEvent ? 'A dust storm is in progress: coarse dust (PM10) is far above fine dust. This is not winter smog.' : seasonInfo(lat, lon, new Date().getUTCMonth()).note,
    community: await nearbySummary(lat, lon),
  });
  if ('error' in result) return result;
  if (result.report && looksLikeQuestion(input.question)) return { ...result, report: undefined };
  if (!result.report) return result;

  const saved = await submitReport(result.report, lat, lon, input.ip);
  if (!saved.ok) return { ...result, answer: saved.error, report: undefined };
  const thanks = { ...result, answer: firstSentence(result.answer) };
  if (!isLatin(result.answer)) return thanks;
  const others = (await nearbySummary(lat, lon)).total - 1;
  const tail = others > 0 ? `${others} ${others === 1 ? 'neighbour has' : 'neighbours have'} also reported something nearby today.` : 'You are the first to report here today.';
  return { ...thanks, answer: `${thanks.answer} ${tail}` };
}