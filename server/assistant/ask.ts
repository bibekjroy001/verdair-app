import { z } from 'zod';
import {
  PROFILES,
  VERDICT_RANK,
  inferProfile,
  ruleVerdict,
  type Profile,
  type Verdict,
} from '../../shared/advice/askRules.ts';
import { TRANSPORT } from '../../shared/advice/lowEmission.ts';
import { listEnvironmentRisks } from '../../shared/air/healthRisks.ts';
import { isReportCategory, type ReportCategory } from '../../shared/input/communityCategories.ts';
import { sanitizeAndGuardPrompt } from '../../shared/input/security.ts';
import { summaryForPrompt, type CommunitySummary } from '../community/community.ts';
import { generateJson } from '../services/llm.ts';
import { INDOOR_FALLBACK_TIPS, INDOOR_HACKS, SIMPLE_STYLE_LINE, SYSTEM_PROMPT } from './prompts.ts';
import { splitSentences } from './sentences.ts';

export const LANGUAGES = ['English', 'Hindi', 'Bengali', 'Assamese', 'Nepali'] as const;

export interface AskFacts {
  place: string;
  aqi: number;
  pm25: number;
  pm10: number;
  temp: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  localHour: number;
  precip: number;
  condition: string;
  fog: string;
  month: string;
  bestTime: string;
  worstTime: string;
}

export interface AskContext {
  lifestyle?: unknown;
  /** The visitor asked for short, everyday words. */
  simple?: boolean;
  season: string;
  community: CommunitySummary;
}

export interface AskResult {
  answer: string;
  verdict: Verdict;
  source: string;
  facts: AskFacts;
  remember?: string;
  report?: ReportCategory;
}

const PROFILE_TEXT: Record<Profile, string> = {
  general: 'a healthy adult',
  child: 'a young child (more sensitive to dust)',
  elderly: 'an elderly person (more sensitive to dust)',
  asthma: 'a person with asthma or lung disease',
  athlete: 'a person exercising hard outdoors (breathes in much more air)',
};

function verdictAnswer(facts: AskFacts, verdict: Verdict): string {
  const { place, aqi, bestTime } = facts;
  if (verdict === 'avoid') {
    const goOut = bestTime.includes('No clean') ? '.' : `, and go out around ${bestTime} if you must.`;
    return `Air in ${place} is poor right now (AQI ${aqi}). Stay indoors with windows closed${goOut}`;
  }
  if (verdict === 'caution')
    return `Air in ${place} is moderate (AQI ${aqi}). Keep outdoor activity short and easy. Best time outside: ${bestTime}.`;
  return `Air in ${place} is clean (AQI ${aqi}). Normal outdoor activity is fine.`;
}

/**
 * The answer used when no AI is available. It is built from the numbers and the safety verdict, and an indoor-air
 * question also gets the same listed hacks the AI is limited to, so the answer still fits what was asked.
 */
function ruleAnswer(question: string, facts: AskFacts, verdict: Verdict): string {
  const answer = verdictAnswer(facts, verdict);
  return INDOOR_TOPIC.test(question) ? `${answer} ${INDOOR_FALLBACK_TIPS.join('. ')}.` : answer;
}

/** Home-remedy tips that do not clean the air. The AI sometimes suggests them, so sentences with them are removed. */
const MYTH_TIPS = /bowl of water|hot shower|steam|humidifier|water near|essential oil|salt lamp|houseplant/i;
function dropMythTips(text: string): string {
  const kept = splitSentences(text).filter((sentence) => !MYTH_TIPS.test(sentence));
  return kept.length ? kept.join(' ') : text;
}

const firstSentences = (text: string, count: number) => splitSentences(text).slice(0, count).join(' ');

/** Cuts a long text at the last full stop that fits. If there is none, it cuts at the limit. */
function trimToSentence(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  return cut.slice(0, Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.')) + 1) || cut;
}

/** The input cleaner writes quotes as HTML codes. We turn them back so the model reads normal text. */
const restoreQuotes = (text: string) => text.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

/** Text or a number from the request or the model, cleaned for use in a prompt. Anything unsafe becomes an empty string. */
function cleanText(value: unknown, maxChars: number): string {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  const scan = sanitizeAndGuardPrompt(text, maxChars);
  return scan.isSafe ? restoreQuotes(scan.sanitizedText).trim() : '';
}

const MAX_QUESTION_CHARS = 200;
const MAX_LIFESTYLE_CHARS = 300;
const MAX_REMEMBER_CHARS = 200;
const MAX_ANSWER_CHARS = 900;
const MAX_ANSWER_SENTENCES = 3;
const LLM_TIMEOUT_MS = 8000;
const DEFAULT_LANGUAGE = 'the same language the user asked in';
const INDOOR_TOPIC = /indoor|inside|flat|apartment|house|home|room|purifier|kitchen/i;

const INDOOR_TOPIC_LINE =
  'TOPIC: INDOOR AIR. Reply with exactly 2 items from INDOOR_HACKS fitted to their situation. Any technique not listed there (showers, bowls of water, humidifiers, fans) is wrong.';

interface PromptInput {
  question: string;
  lifestyle: string;
  profile: Profile;
  language: string;
  facts: AskFacts;
  context: AskContext;
}

function buildPrompt({ question, lifestyle, profile, language, facts, context }: PromptInput): string {
  const risks = listEnvironmentRisks({
    temp: facts.temp,
    humidity: facts.humidity,
    precip: facts.precip,
    aqi: facts.aqi,
  });
  const transport = Object.fromEntries(TRANSPORT.map((mode) => [mode.label, mode.gramsPerKm]));
  return [
    ...(INDOOR_TOPIC.test(question) ? [INDOOR_TOPIC_LINE] : []),
    ...(context.simple ? [SIMPLE_STYLE_LINE] : []),
    `FACTS: ${JSON.stringify(facts)}`,
    `SEASON: ${context.season}`,
    `COMMUNITY: ${summaryForPrompt(context.community)}`,
    `PROFILE: ${lifestyle || 'unknown'}`,
    `INDOOR_HACKS: ${JSON.stringify(INDOOR_HACKS)}`,
    `TRANSPORT_G_CO2_PER_KM: ${JSON.stringify(transport)}`,
    `RISKS: ${JSON.stringify(risks)}`,
    `PERSON: ${PROFILE_TEXT[profile]}`,
    `LANGUAGE: ${language}`,
    `QUESTION: ${question}`,
  ].join('\n');
}

/** The model's JSON: only a non-empty answer is required; verdict, remember and report are checked where they are used. */
const AiAnswerSchema = z.object({
  answer: z.string().min(1),
  verdict: z.unknown().optional(),
  remember: z.unknown().optional(),
  report: z.unknown().optional(),
});
type AiAnswer = z.infer<typeof AiAnswerSchema>;

const hasAnswer = (data: unknown): data is AiAnswer => AiAnswerSchema.safeParse(data).success;
const isVerdict = (value: unknown): value is Verdict => typeof value === 'string' && Object.hasOwn(VERDICT_RANK, value);

/** The AI may make the verdict stricter than the rules, but never milder: the rules set the floor. */
function buildAiResult(ai: { data: AiAnswer; provider: string }, facts: AskFacts, floor: Verdict): AskResult {
  const { data } = ai;
  const aiVerdict = isVerdict(data.verdict) ? data.verdict : floor;
  const verdict = VERDICT_RANK[aiVerdict] >= VERDICT_RANK[floor] ? aiVerdict : floor;
  const remember = cleanText(data.remember, MAX_REMEMBER_CHARS);
  const shortAnswer = trimToSentence(data.answer, MAX_ANSWER_CHARS);
  return {
    answer: firstSentences(dropMythTips(shortAnswer), MAX_ANSWER_SENTENCES),
    verdict,
    source: ai.provider,
    facts,
    ...(remember ? { remember } : {}),
    ...(isReportCategory(data.report) ? { report: data.report } : {}),
  };
}

/** The question, profile and language come straight from the request body, so they are not checked yet. */
export interface AskInput {
  question: unknown;
  profile?: unknown;
  language?: unknown;
  facts: AskFacts;
  context: AskContext;
}

type Understood = { error: string } | { question: string; lifestyle: string; profile: Profile; language: string };

/** Cleans the raw request. If no profile or language was chosen, it works them out from the question. */
function understand({
  question: rawQuestion,
  profile: rawProfile,
  language: rawLanguage,
  context,
}: AskInput): Understood {
  const scan = sanitizeAndGuardPrompt(typeof rawQuestion === 'string' ? rawQuestion : '', MAX_QUESTION_CHARS);
  if (!scan.sanitizedText.trim()) return { error: 'Please type a question.' };
  if (!scan.isSafe) return { error: 'That question could not be processed. Please rephrase it.' };
  const question = restoreQuotes(scan.sanitizedText);
  const lifestyle = cleanText(context.lifestyle, MAX_LIFESTYLE_CHARS);
  return {
    question,
    lifestyle,
    profile: PROFILES.find((profile) => profile === rawProfile) ?? inferProfile(`${question} ${lifestyle}`),
    language: LANGUAGES.find((language) => language === rawLanguage) ?? DEFAULT_LANGUAGE,
  };
}

/** Answers with the AI when one is available, and with fixed rules when not. */
export async function answerQuestion(input: AskInput): Promise<AskResult | { error: string }> {
  const understood = understand(input);
  if ('error' in understood) return understood;
  const { facts, context } = input;
  const floor = ruleVerdict(facts.aqi, understood.profile);

  const prompt = buildPrompt({ ...understood, facts, context });
  const ai = await generateJson(SYSTEM_PROMPT, prompt, hasAnswer, LLM_TIMEOUT_MS);
  if (!ai) return { answer: ruleAnswer(understood.question, facts, floor), verdict: floor, source: 'rules', facts };
  return buildAiResult(ai, facts, floor);
}
