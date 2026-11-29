import { seasonInfo } from '../../shared/air/season.ts';
import type { ReportCategory } from '../../shared/input/communityCategories.ts';
import { nearbySummary, submitReport } from '../community/community.ts';
import { answerQuestion, type AskFacts, type AskResult } from './ask.ts';
import { splitSentences } from './sentences.ts';

interface AssistantInput {
  question: string;
  profile?: unknown;
  language?: unknown;
  lifestyle?: unknown;
  simple?: boolean;
  lat: number;
  lon: number;
  facts: AskFacts;
  ip: string;
}

/** Coarse dust (PM10) this high, and this far above fine dust (PM2.5), points to a dust storm, not smog. */
const DUST_STORM_MIN_PM10 = 150;
const DUST_STORM_PM10_TO_PM25 = 3;
const DUST_STORM_NOTE =
  'A dust storm is in progress: coarse dust (PM10) is far above fine dust. This is not winter smog.';

const QUESTION_WORDS = /\?|^\s*(what|how|is|are|can|should|where|who|do|does|why|when|will|any)\b/i;
const looksLikeQuestion = (text: string) => QUESTION_WORDS.test(text);
const firstSentence = (text: string) => splitSentences(text)[0] ?? text;

/** Only Latin-script text gets the English "neighbours" sentence added. */
const isLatin = (text: string) => !/[^\p{Script=Latin}\p{P}\p{N}\p{Z}\p{S}\s]/u.test(text);

function seasonNote({ lat, lon, facts }: AssistantInput): string {
  const isDustStorm = facts.pm10 >= DUST_STORM_MIN_PM10 && facts.pm10 > DUST_STORM_PM10_TO_PM25 * facts.pm25;
  if (isDustStorm) return DUST_STORM_NOTE;
  return seasonInfo(lat, lon, new Date().getUTCMonth()).note;
}

/** Tells the user how many other neighbours reported today. The count includes the report just saved. */
async function neighbourNote(lat: number, lon: number): Promise<string> {
  const others = (await nearbySummary(lat, lon)).total - 1;
  if (others <= 0) return 'You are the first to report here today.';
  return `${others} ${others === 1 ? 'neighbour has' : 'neighbours have'} also reported something nearby today.`;
}

/** Saves the smoke report the user spoke about, and shortens the reply to a thank you. */
async function fileReport(report: ReportCategory, result: AskResult, input: AssistantInput): Promise<AskResult> {
  const { lat, lon } = input;
  const saved = await submitReport(report, lat, lon, input.ip);
  if (!saved.ok) return { ...result, answer: saved.error, report: undefined };
  const thanks = { ...result, answer: firstSentence(result.answer) };
  if (!isLatin(result.answer)) return thanks;
  return { ...thanks, answer: `${thanks.answer} ${await neighbourNote(lat, lon)}` };
}

/** One entry point for typed and spoken questions: adds season and neighbourhood context, and files voice reports. */
export async function runAssistant(input: AssistantInput): Promise<AskResult | { error: string }> {
  const { question, profile, language, facts, lat, lon } = input;
  const context = {
    lifestyle: input.lifestyle,
    simple: input.simple,
    season: seasonNote(input),
    community: await nearbySummary(lat, lon),
  };
  const result = await answerQuestion({ question, profile, language, facts, context });
  if ('error' in result || !result.report) return result;
  // A real question that mentions smoke is not a report.
  if (looksLikeQuestion(question)) return { ...result, report: undefined };
  return fileReport(result.report, result, input);
}
