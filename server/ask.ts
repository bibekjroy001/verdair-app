import { generateJson } from './llm.ts';
import { TRANSPORT } from '../src/utils/lowEmission.ts';
import { environmentRisks } from '../src/utils/healthRisks.ts';
import { sanitizeAndGuardPrompt } from '../src/utils/security.ts';
import { PROFILES, RANK, inferProfile, ruleVerdict, type Profile, type Verdict } from '../src/utils/askRules.ts';

export const LANGUAGES = ['English', 'Hindi', 'Bengali', 'Assamese', 'Nepali'] as const;

export interface AskFacts {
  place: string;
  aqi: number;
  pm25: number;
  pm10: number;
  temp: number;
  humidity: number;
  windSpeed: number;
  localHour: number;
  precip: number;
  month: string;
  bestTime: string;
  worstTime: string;
}

export interface AskResult {
  answer: string;
  verdict: Verdict;
  source: string;
  facts: AskFacts;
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

const SYSTEM = `You are AeroGuard's air-quality advisor. Answer the user's question using ONLY the numbers in FACTS and the conditions in RISKS.
Never invent readings, cities or health claims.
If the question is about disease, infection or health: name the 2 most likely diseases from RISKS that are realistic for this place and month (if RISKS is short, add diseases typical for this region in this month, such as post-monsoon dengue), say why this weather favours them, then give 2 quick ways to stay protected in the same breath. Say these are risks from today's conditions, not reports of an outbreak. Never diagnose; for fever or severe symptoms say to see a doctor. Be specific: mention the actual AQI or time window that drives your answer.
If the question is about routines, commuting, cooking, heating or what to change: give one low-emission routine that fits their lifestyle and today's AQI and time windows, one sustainable alternative, and the direct impact using TRANSPORT_G_CO2_PER_KM (say the distance you assumed, and that figures are estimates). Use ONLY those figures for emissions; for cooking or heating, give no numbers, only the direction (for example LPG or induction instead of burning wood). Mention what the choice means for the family's own exposure.
This will be read aloud: max 2 short sentences and under 45 words in total (up to 3 sentences and 60 words for routine or lifestyle questions), no lists, no symbols, no markdown, plain words, no medical diagnosis. If the question is not about air, weather, health or disease risk, say you can only help with air quality and health.
Reply as JSON: {"answer": string, "verdict": "go" | "caution" | "avoid"}. Write "answer" in the requested language.`;

function trimToSentence(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.')) + 1) || cut;
}

const hits = new Map<string, number[]>();
export function rateLimited(ip: string, max = 8, windowMs = 60_000): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > max;
}

export async function answerQuestion(
  rawQuestion: unknown,
  rawProfile: unknown,
  rawLanguage: unknown,
  facts: AskFacts,
): Promise<AskResult | { error: string }> {
  const scan = sanitizeAndGuardPrompt(String(rawQuestion ?? ''), 200);
  if (!scan.sanitizedText.trim()) return { error: 'Please type a question.' };
  if (!scan.isSafe) return { error: 'That question could not be processed. Please rephrase it.' };

  const profile: Profile = PROFILES.find((p) => p === rawProfile) ?? inferProfile(scan.sanitizedText);
  const language = LANGUAGES.find((l) => l === rawLanguage) ?? 'the same language the user asked in';
  const floor = ruleVerdict(facts.aqi, profile);

  const ai = await generateJson(
    SYSTEM,
    `FACTS: ${JSON.stringify(facts)}\nTRANSPORT_G_CO2_PER_KM: ${JSON.stringify(Object.fromEntries(TRANSPORT.map((t) => [t.label, t.gPerKm])))}\nRISKS: ${JSON.stringify(environmentRisks({ temp: facts.temp, humidity: facts.humidity, precip: facts.precip, aqi: facts.aqi }))}\nPERSON: ${PROFILE_TEXT[profile]}\nLANGUAGE: ${language}\nQUESTION: ${scan.sanitizedText}`,
    (d) => typeof (d as { answer?: unknown })?.answer === 'string' && (d as { answer: string }).answer.length > 0,
    8000,
  );

  if (!ai) return { answer: ruleAnswer(facts, floor), verdict: floor, source: 'rules', facts };
  const data = ai.data as { answer: string; verdict?: Verdict };
  const aiVerdict = data.verdict && data.verdict in RANK ? data.verdict : floor;
  const verdict = RANK[aiVerdict] >= RANK[floor] ? aiVerdict : floor;
  return { answer: trimToSentence(data.answer, 900), verdict, source: ai.provider, facts };
}
