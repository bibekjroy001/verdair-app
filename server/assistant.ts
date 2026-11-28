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

const isLatin = (s: string) => !/[^\u0000-\u024F\u2000-\u206F]/.test(s);

/** One entry point for typed and spoken questions: adds season and neighbourhood context, and files voice reports. */
export async function runAssistant(input: AssistantInput): Promise<AskResult | { error: string }> {
  const { lat, lon } = input;
  const result = await answerQuestion(input.question, input.profile, input.language, input.facts, {
    lifestyle: input.lifestyle,
    season: seasonInfo(lat, lon, new Date().getUTCMonth()).note,
    community: await nearbySummary(lat, lon),
  });
  if ('error' in result || !result.report) return result;

  const saved = await submitReport(result.report, lat, lon, input.ip);
  if (!saved.ok) return { ...result, answer: saved.error, report: undefined };
  if (!isLatin(result.answer)) return result;
  const others = (await nearbySummary(lat, lon)).total - 1;
  const tail = others > 0 ? `${others} ${others === 1 ? 'neighbour has' : 'neighbours have'} also reported something nearby today.` : 'You are the first to report here today.';
  return { ...result, answer: `${result.answer} ${tail}` };
}