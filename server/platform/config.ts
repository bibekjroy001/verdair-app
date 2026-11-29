/**
 * Every environment variable the server reads, in one place.
 * Each value is read fresh every time, so changes in tests and in `vercel env` apply at once.
 */
const read = (name: string): string | undefined => process.env[name] || undefined;

export const config = {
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
