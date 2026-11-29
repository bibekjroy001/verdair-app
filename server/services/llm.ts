import { z } from 'zod';
import { waitForAiTurn, type AiProvider } from '../platform/aiGate.ts';
import { config } from '../platform/config.ts';
import { errorMessage } from '../platform/errors.ts';
import { GeminiReplySchema } from './geminiReply.ts';

export type Provider = AiProvider;

const MAX_TOKENS = 700;
/** Low enough to keep answers factual, but high enough that the wording does not sound robotic. */
const TEMPERATURE = 0.4;
/** The total time all providers share for one request, unless the caller asks for another limit. */
const DEFAULT_BUDGET_MS = 5000;

const ClaudeReplySchema = z.object({ content: z.array(z.object({ text: z.string().optional() })).optional() });

/** A reply that does not match the schema counts as a failed call, so the next provider is tried. */
async function readReply<S extends z.ZodType>(response: Response, schema: S, name: string): Promise<z.infer<S>> {
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) throw new Error(`${name} returned malformed data`);
  return parsed.data;
}

async function callGemini(system: string, user: string, signal: AbortSignal): Promise<string> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiKey ?? '' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: TEMPERATURE,
          maxOutputTokens: MAX_TOKENS,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      signal,
    },
  );
  if (!response.ok) throw new Error(`Gemini ${response.status}`);
  const data = await readReply(response, GeminiReplySchema, 'Gemini');
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

async function callClaude(system: string, user: string, signal: AbortSignal): Promise<string> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.anthropicKey ?? '',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.anthropicModel,
      max_tokens: MAX_TOKENS,
      system,
      messages: [{ role: 'user', content: user }],
    }),
    signal,
  });
  if (!response.ok) throw new Error(`Claude ${response.status}`);
  const data = await readReply(response, ClaudeReplySchema, 'Claude');
  return data.content?.[0]?.text ?? '';
}

const CALLERS: Record<Provider, typeof callGemini> = { gemini: callGemini, claude: callClaude };

/** The providers that have an API key, in the order we try them. */
export function configuredProviders(): Provider[] {
  const order: Provider[] = config.claudeFirst ? ['claude', 'gemini'] : ['gemini', 'claude'];
  return order.filter((provider) => (provider === 'gemini' ? config.geminiKey : config.anthropicKey));
}

/** The model may wrap its JSON in other text, so we parse from the first "{" to the last "}". */
function parseJson(text: string): unknown {
  const match = text.match(/\{[\s\S]*\}/);
  return match ? JSON.parse(match[0]) : null;
}

/**
 * Tries each configured provider in order, all within one shared time limit. Returns null if none gives a usable answer.
 * If `accept` is a type guard, the returned data gets that type.
 */
export async function generateJson<T>(
  system: string,
  user: string,
  accept: (data: unknown) => data is T,
  budgetMs?: number,
): Promise<{ data: T; provider: Provider } | null>;
export async function generateJson(
  system: string,
  user: string,
  accept: (data: unknown) => boolean,
  budgetMs?: number,
): Promise<{ data: unknown; provider: Provider } | null>;
export async function generateJson(
  system: string,
  user: string,
  accept: (data: unknown) => boolean,
  budgetMs = DEFAULT_BUDGET_MS,
): Promise<{ data: unknown; provider: Provider } | null> {
  const deadline = Date.now() + budgetMs;
  const signal = AbortSignal.timeout(budgetMs);
  for (const provider of configuredProviders()) {
    try {
      await waitForAiTurn(provider, deadline - Date.now());
      const data = parseJson(await CALLERS[provider](system, user, signal));
      if (accept(data)) return { data, provider };
    } catch (error) {
      console.warn(`[insight] ${provider} failed:`, errorMessage(error));
    }
  }
  return null;
}
