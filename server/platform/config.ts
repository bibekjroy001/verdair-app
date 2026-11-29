/**
 * Every environment variable the server reads, in one place.
 * Each value is read fresh every time, so changes in tests and in `vercel env` apply at once.
 */
const read = (name: string): string | undefined => process.env[name] || undefined;

const readPositive = (name: string, fallback: number): number => {
  const value = Number(read(name));
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

export const config = {
  /** How many calls a minute the server sends to each AI provider. Extra calls wait in a queue. */
  get aiCallsPerMinute() {
    return readPositive('AI_CALLS_PER_MINUTE', 20);
  },
  /** The longest a call may wait in the queue. A call's own time limit can shorten this. */
  get aiQueueMaxWaitMs() {
    return readPositive('AI_QUEUE_MAX_WAIT_MS', 5 * 60 * 1000);
  },
  get geminiKey() {
    return read('GEMINI_API_KEY');
  },
  get anthropicKey() {
    return read('ANTHROPIC_API_KEY');
  },
  get claudeFirst() {
    return read('LLM_PRIMARY') === 'claude';
  },
  get geminiModel() {
    return read('GEMINI_MODEL') ?? 'gemini-2.5-flash';
  },
  get anthropicModel() {
    return read('ANTHROPIC_MODEL') ?? 'claude-haiku-4-5';
  },
  get sttModelOverride() {
    return read('GEMINI_STT_MODEL');
  },
  get ttsModelOverride() {
    return read('GEMINI_TTS_MODEL');
  },
  get voice() {
    return read('GEMINI_VOICE') ?? 'Kore';
  },
  get ipHashSalt() {
    return process.env.IP_HASH_SALT ?? '';
  },
  get redisUrl() {
    return read('KV_REST_API_URL') ?? read('UPSTASH_REDIS_REST_URL');
  },
  get redisToken() {
    return read('KV_REST_API_TOKEN') ?? read('UPSTASH_REDIS_REST_TOKEN');
  },
};
