export type Provider = 'gemini' | 'claude';

const MAX_TOKENS = 700;

async function callGemini(system: string, user: string, signal: AbortSignal): Promise<string> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: MAX_TOKENS,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
    signal,
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

async function callClaude(system: string, user: string, signal: AbortSignal): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5',
      max_tokens: MAX_TOKENS,
      system,
      messages: [{ role: 'user', content: user }],
    }),
    signal,
  });
  if (!res.ok) throw new Error(`Claude ${res.status}`);
  const data = (await res.json()) as { content?: { text?: string }[] };
  return data.content?.[0]?.text ?? '';
}

const CALLERS: Record<Provider, typeof callGemini> = { gemini: callGemini, claude: callClaude };

export function configuredProviders(): Provider[] {
  const order: Provider[] = process.env.LLM_PRIMARY === 'claude' ? ['claude', 'gemini'] : ['gemini', 'claude'];
  return order.filter((p) => (p === 'gemini' ? process.env.GEMINI_API_KEY : process.env.ANTHROPIC_API_KEY));
}

function parseJson(text: string): unknown {
  const match = text.match(/\{[\s\S]*\}/);
  return match ? JSON.parse(match[0]) : null;
}

/** Tries each configured provider in order within one shared time budget. Returns null if none succeed. */
export async function generateJson(
  system: string,
  user: string,
  accept: (data: unknown) => boolean,
  budgetMs = 5000,
): Promise<{ data: unknown; provider: Provider } | null> {
  const signal = AbortSignal.timeout(budgetMs);
  for (const provider of configuredProviders()) {
    try {
      const data = parseJson(await CALLERS[provider](system, user, signal));
      if (accept(data)) return { data, provider };
    } catch (err) {
      console.warn(`[insight] ${provider} failed:`, err instanceof Error ? err.message : err);
    }
  }
  return null;
}
