import { z } from 'zod';
import { plainAqiLabel } from './airQualityAdvice.ts';
import { AQI, COLD_OUTSIDE_C } from '../air/thresholds.ts';

/** Limits are in characters. The prompt below asks for fewer words, so these only catch runaway answers. */
export const InsightSchema = z.object({
  sentence: z.string().trim().min(8).max(160),
  actionPill: z.string().trim().min(2).max(32),
  headline: z.string().trim().min(4).max(70),
  advice: z.string().trim().min(8).max(200),
});

export type Insight = z.infer<typeof InsightSchema>;

export interface InsightFacts {
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  temp: number;
  humidity: number;
  windSpeed: number;
  precip: number;
  localHour: number;
  isTrap: boolean;
  isSolarWindow: boolean;
  regime: string;
  condition?: string;
}

export const INSIGHT_SYSTEM = `You write the on-screen text of a living-plant widget that shows local air quality to ordinary people aged 10 to 80.
Use plain everyday words. Say "fine dust" instead of PM2.5. AQI is the only acronym allowed. Use only the numbers given; never invent readings. If it is 30 C or hotter, never tell people to open windows or exercise outside in the afternoon. No dashes, emoji or exclamation marks.
The line "PLAIN LABEL" names the air right now: Good, Fine, Moderate, Unhealthy, Very unhealthy or Hazardous. When you describe the air, use exactly that word and no other, in lower case unless it starts a sentence (say "Air is very unhealthy", not "Air is Very unhealthy"). Never say "severe" or "hazardous" unless it is the label. Never call air "unhealthy" or tell people to wear a mask when the label is "Fine" or "Good".
Return JSON only: {"sentence":"","actionPill":"","headline":"","advice":""}
- sentence: the plant speaks in first person, at most 20 words, about how the air feels on its leaves.
- actionPill: an instruction of at most 4 words.
- headline: at most 8 words, the one thing the person should know.
- advice: at most 30 words, one practical tip. Mention a time of day only if the data supports it.
If AQI is above ${AQI.FINE}, it is ${COLD_OUTSIDE_C} C or colder, or there is fog, never suggest opening windows, fresh air, walks or exercise outside.`;

export function buildInsightPrompt(facts: InsightFacts): string {
  const trapAnswer = facts.isTrap ? 'yes' : 'no';
  const solarAnswer = facts.isSolarWindow ? 'yes' : 'no';
  return `AQI ${facts.aqi}; PLAIN LABEL: ${plainAqiLabel(facts.aqi).label}; fine dust PM2.5 ${facts.pm25}, PM10 ${facts.pm10}, NO2 ${facts.no2} ug/m3; ${facts.temp}C; humidity ${facts.humidity}%; wind ${facts.windSpeed} km/h; rain ${facts.precip} mm; sky ${facts.condition ?? 'unknown'}; local hour ${facts.localHour}; morning smog trap ${trapAnswer}; clean midday window ${solarAnswer}; weather mood ${facts.regime}.`;
}

/** The rule-based wording, plus the conditions the AI's wording is checked against. */
export interface InsightBase extends Insight {
  aqi: number;
  temp: number;
  fogActive: boolean;
  extremeHeat: boolean;
}

/** Words that invite people outside or to open a window. */
const OUTDOOR_INVITE =
  /open (a |the |your |all )?windows?|fresh air|go (out|outside)|walk|jog|run outside|exercise outdoors/i;

/** Air band words the AI might use. "severe" counts as hazardous because the page never uses it. */
const BAND_WORDS: [label: string, pattern: RegExp][] = [
  ['Hazardous', /\b(hazardous|severe)\b/i],
  ['Very unhealthy', /\bvery unhealthy\b/i],
  ['Unhealthy', /(?<!very )\bunhealthy\b/i],
  ['Moderate', /\bmoderate\b/i],
];

const namesOtherBand = (text: string, label: string): boolean =>
  BAND_WORDS.some(([name, pattern]) => name !== label && pattern.test(text));

/**
 * The AI may only change the tone of the advice. It must never make it unsafe or name a different air band than the page headline.
 * If a field invites people outside in unsafe conditions, or names another band, we use the rule-based text for that field.
 */
export function mergeInsight(insight: Insight, base: InsightBase): Insight {
  const { label } = plainAqiLabel(base.aqi);
  const isUnsafeOutside = base.aqi > AQI.FINE || base.temp <= COLD_OUTSIDE_C || base.fogActive || base.extremeHeat;
  const pickSafeText = (field: keyof Insight): string => {
    const text = insight[field];
    const isUnsafeInvite = isUnsafeOutside && OUTDOOR_INVITE.test(text);
    return isUnsafeInvite || namesOtherBand(text, label) ? base[field] : text;
  };
  return {
    sentence: pickSafeText('sentence'),
    actionPill: base.aqi > AQI.UNHEALTHY ? base.actionPill : pickSafeText('actionPill'),
    headline: pickSafeText('headline'),
    advice: pickSafeText('advice'),
  };
}
