import {
  InsightSchema,
  INSIGHT_SYSTEM,
  buildInsightPrompt,
  type Insight,
  type InsightFacts,
} from '../../shared/advice/insightSchema.ts';
import { generateJson } from './llm.ts';

export interface InsightResult {
  insight: Insight;
  provider: string;
}

/** Asks the AI for the short sentences shown on the page. Returns null if no provider gives a valid answer. */
export async function getInsight(facts: InsightFacts): Promise<InsightResult | null> {
  const result = await generateJson(
    INSIGHT_SYSTEM,
    buildInsightPrompt(facts),
    (data) => InsightSchema.safeParse(data).success,
  );
  if (!result) return null;
  return { insight: InsightSchema.parse(result.data), provider: result.provider };
}
