import { generateJson } from './llm.ts';
import { InsightSchema, INSIGHT_SYSTEM, buildInsightPrompt, type Insight, type InsightFacts } from '../src/utils/insightSchema.ts';

export interface InsightResult {
  insight: Insight;
  provider: string;
}

export async function getInsight(facts: InsightFacts): Promise<InsightResult | null> {
  const result = await generateJson(
    INSIGHT_SYSTEM,
    buildInsightPrompt(facts),
    (d) => InsightSchema.safeParse(d).success,
  );
  if (!result) return null;
  return { insight: InsightSchema.parse(result.data), provider: result.provider };
}
