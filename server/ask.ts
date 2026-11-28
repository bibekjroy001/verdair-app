import { generateJson } from './llm.ts';
import { summaryForPrompt, type CommunitySummary } from './community.ts';
import { TRANSPORT } from '../src/utils/lowEmission.ts';
import { environmentRisks } from '../src/utils/healthRisks.ts';
import { sanitizeAndGuardPrompt } from '../src/utils/security.ts';
import { PROFILES, RANK, inferProfile, ruleVerdict, type Profile, type Verdict } from '../src/utils/askRules.ts';
import { isReportCategory, type ReportCategory } from '../src/utils/communityCategories.ts';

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

function ruleAnswer(f: AskFacts, verdict: Verdict): string {
  if (verdict === 'avoid') return `Air in ${f.place} is poor right now (AQI ${f.aqi}). Stay indoors with windows closed${f.bestTime.includes('No clean') ? '.' : `, and go out around ${f.bestTime} if you must.`}`;
  if (verdict === 'caution') return `Air in ${f.place} is moderate (AQI ${f.aqi}). Keep outdoor activity short and easy. Best time outside: ${f.bestTime}.`;
  return `Air in ${f.place} is clean (AQI ${f.aqi}). Normal outdoor activity is fine.`;
}

const SYSTEM = `You are Verdair's air-quality advisor. Answer the user's question using ONLY the numbers in FACTS, SEASON, COMMUNITY and RISKS.
Never invent readings, cities or health claims. If FACTS show temp 35 or feelsLike 38 or more, never suggest opening windows or exercising outdoors in the daytime; advise water, shade and staying inside until evening. Be specific: mention the actual AQI or time window that drives your answer.
HEALTH or disease questions: name the 2 most likely diseases from RISKS that are realistic for this place and month (if RISKS is short, add diseases typical for this region and month), say why this weather favours them, then give 2 quick ways to stay protected. Say these are risks from today's conditions, not reports of an outbreak. Never diagnose; for fever or severe symptoms say to see a doctor.
FOG or visibility questions: use FACTS.fog and FACTS.condition. Say the fog class and time window as given and advise slow driving, lights on and delaying travel.
ROUTINE, commuting, cooking, heating or "what should I change" questions: give one low-emission routine that fits their lifestyle (use PROFILE), today's AQI and time windows, one sustainable alternative, and the direct impact using TRANSPORT_G_CO2_PER_KM (say the distance you assumed and that figures are estimates). Use ONLY those figures for emissions; for cooking or heating give no numbers, only the direction (LPG or induction instead of burning wood). If SEASON says winter smog, warm-up advice must avoid burning anything: layers, electric heater, hot-water bottle.
INDOOR air questions: pick the 2 most useful items from INDOOR_HACKS for their situation and say them plainly; invent no other indoor techniques.
COMMUNITY or group questions (society, school, workplace): give 2 concrete shared actions with the effect on exposure; do not invent numbers.
NEIGHBOURHOOD questions ("what is happening near me"): use COMMUNITY, always say these are unverified reports from neighbours, and say plainly when there are none.
If the person reports smoke, burning, dust or fumes they can see, set "report" to one of waste_burning, diesel_genset, construction_dust, vehicular_idling, industrial_smoke, and reply with exactly one short sentence saying thanks and that you have shared it with their neighbours. Never promise that authorities will act.
If the person tells you about their lifestyle (commute, cooking fuel, heating, household members), set "remember" to one short line (max 200 characters) that merges it with PROFILE and contains only facts the person said (no advice, no opinions). Otherwise omit "remember".
This will be read aloud: max 2 short sentences and under 45 words in total (up to 3 sentences and 55 words for routine or lifestyle questions), no lists, no symbols, no markdown, plain words. If the question is not about air, weather, health, disease risk or daily habits, say you can only help with air quality and health.
Reply as JSON: {"answer": string, "verdict": "go" | "caution" | "avoid", "remember"?: string, "report"?: string}. Write "answer" in the requested language.`;

const INDOOR_HACKS = [
  'Build a Corsi-Rosenthal box: a box fan with four furnace filters, clears most dust from a room in about 12 minutes',
  'Wet-mop floors and wipe surfaces with a damp cloth; never dry-sweep, it lifts dust back into the air',
  'Seal door and window gaps with tape or rolled towels, and keep windows shut during the morning smog hours',
  'Run the kitchen fan before lighting the stove, and cook with the fan on',
  'No incense, mosquito coils, candles or burning anything indoors',
];

const DUBIOUS = /bowl of water|hot shower|steam|humidifier|water near|essential oil|salt lamp|houseplant/i;
const dropDubious = (text: string): string => {
  const kept = (text.match(/[^.!?\u0964]+[.!?\u0964]+/g) ?? [text]).filter((s) => !DUBIOUS.test(s));
  return kept.length ? kept.join(' ').trim() : text;
};

const maxSentences = (text: string, n: number) => (text.match(/[^.!?\u0964]+[.!?\u0964]+/g) ?? [text]).slice(0, n).map((s) => s.trim()).join(' ');

function trimToSentence(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.')) + 1) || cut;
}

const decode = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

const clean = (value: unknown, max: number): string => {
  const scan = sanitizeAndGuardPrompt(String(value ?? ''), max);
  return scan.isSafe ? decode(scan.sanitizedText).trim() : '';
};

const MAX_QUESTION_CHARS = 200;
const MAX_LIFESTYLE_CHARS = 300;
const MAX_REMEMBER_CHARS = 200;
const MAX_ANSWER_CHARS = 900;
const MAX_ANSWER_SENTENCES = 3;
const LLM_TIMEOUT_MS = 8000;
const INDOOR_TOPIC = /indoor|inside|flat|apartment|house|home|room|purifier|kitchen/i;

interface PromptInput {
  question: string;
  lifestyle: string;
  profile: Profile;
  language: string;
  facts: AskFacts;
  ctx: AskContext;
}

function buildPrompt({ question, lifestyle, profile, language, facts, ctx }: PromptInput): string {
  const risks = environmentRisks({ temp: facts.temp, humidity: facts.humidity, precip: facts.precip, aqi: facts.aqi });
  const transport = Object.fromEntries(TRANSPORT.map((t) => [t.label, t.gPerKm]));
  return [
    ...(INDOOR_TOPIC.test(question) ? ['TOPIC: INDOOR AIR. Reply with exactly 2 items from INDOOR_HACKS fitted to their situation. Any technique not listed there (showers, bowls of water, humidifiers, fans) is wrong.'] : []),
    `FACTS: ${JSON.stringify(facts)}`,
    `SEASON: ${ctx.season}`,
    `COMMUNITY: ${summaryForPrompt(ctx.community)}`,
    `PROFILE: ${lifestyle || 'unknown'}`,
    `INDOOR_HACKS: ${JSON.stringify(INDOOR_HACKS)}`,
    `TRANSPORT_G_CO2_PER_KM: ${JSON.stringify(transport)}`,
    `RISKS: ${JSON.stringify(risks)}`,
    `PERSON: ${PROFILE_TEXT[profile]}`,
    `LANGUAGE: ${language}`,
    `QUESTION: ${question}`,
  ].join('\n');
}

const hasAnswer = (d: unknown): boolean => typeof (d as { answer?: unknown })?.answer === 'string' && (d as { answer: string }).answer.length > 0;

function buildAiResult(ai: { data: unknown; provider: string }, facts: AskFacts, floor: Verdict): AskResult {
  const data = ai.data as { answer: string; verdict?: Verdict; remember?: unknown; report?: unknown };
  const aiVerdict = data.verdict && data.verdict in RANK ? data.verdict : floor;
  const verdict = RANK[aiVerdict] >= RANK[floor] ? aiVerdict : floor;
  const remember = clean(data.remember, MAX_REMEMBER_CHARS);
  return {
    answer: maxSentences(dropDubious(trimToSentence(data.answer, MAX_ANSWER_CHARS)), MAX_ANSWER_SENTENCES),
    verdict,
    source: ai.provider,
    facts,
    ...(remember ? { remember } : {}),
    ...(isReportCategory(data.report) ? { report: data.report } : {}),
  };
}

export async function answerQuestion(
  rawQuestion: unknown,
  rawProfile: unknown,
  rawLanguage: unknown,
  facts: AskFacts,
  ctx: AskContext,
): Promise<AskResult | { error: string }> {
  const scan = sanitizeAndGuardPrompt(String(rawQuestion ?? ''), MAX_QUESTION_CHARS);
  if (!scan.sanitizedText.trim()) return { error: 'Please type a question.' };
  if (!scan.isSafe) return { error: 'That question could not be processed. Please rephrase it.' };
  const question = decode(scan.sanitizedText);

  const lifestyle = clean(ctx.lifestyle, MAX_LIFESTYLE_CHARS);
  const profile: Profile = PROFILES.find((p) => p === rawProfile) ?? inferProfile(`${question} ${lifestyle}`);
  const language = LANGUAGES.find((l) => l === rawLanguage) ?? 'the same language the user asked in';
  const floor = ruleVerdict(facts.aqi, profile);

  const prompt = buildPrompt({ question, lifestyle, profile, language, facts, ctx });
  const ai = await generateJson(SYSTEM, prompt, hasAnswer, LLM_TIMEOUT_MS);
  if (!ai) return { answer: ruleAnswer(facts, floor), verdict: floor, source: 'rules', facts };
  return buildAiResult(ai, facts, floor);
}