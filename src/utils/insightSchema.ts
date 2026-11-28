import { z } from 'zod';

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
Return JSON only: {"sentence":"","actionPill":"","headline":"","advice":""}
- sentence: the plant speaks in first person, at most 20 words, about how the air feels on its leaves.
- actionPill: an instruction of at most 4 words.
- headline: at most 8 words, the one thing the person should know.
- advice: at most 30 words, one practical tip. Mention a time of day only if the data supports it.
If AQI is above 200 never suggest going outside or opening windows.`;

export function buildInsightPrompt(f: InsightFacts): string {
  return `AQI ${f.aqi}; fine dust PM2.5 ${f.pm25}, PM10 ${f.pm10}, NO2 ${f.no2} ug/m3; ${f.temp}C; humidity ${f.humidity}%; wind ${f.windSpeed} km/h; rain ${f.precip} mm; sky ${f.condition ?? 'unknown'}; local hour ${f.localHour}; morning smog trap ${f.isTrap ? 'yes' : 'no'}; clean midday window ${f.isSolarWindow ? 'yes' : 'no'}; weather mood ${f.regime}.`;
}

/** Hazardous air keeps the rule-based action so a model slip can never say "go outside". */
export function mergeInsight(
  insight: Insight,
  base: { aqi: number; actionPill: string },
): Insight {
  return base.aqi > 200 ? { ...insight, actionPill: base.actionPill } : insight;
}
