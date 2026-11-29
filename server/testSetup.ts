import { afterEach, beforeEach, vi } from 'vitest';

// The server reads these variables on every call; clear them so a developer's real keys never change a test's outcome.
const SERVER_ENV = [
  'GEMINI_API_KEY',
  'ANTHROPIC_API_KEY',
  'LLM_PRIMARY',
  'GEMINI_MODEL',
  'ANTHROPIC_MODEL',
  'GEMINI_STT_MODEL',
  'GEMINI_TTS_MODEL',
  'GEMINI_VOICE',
  'AI_CALLS_PER_MINUTE',
  'AI_QUEUE_MAX_WAIT_MS',
  'IP_HASH_SALT',
  'KV_REST_API_URL',
  'KV_REST_API_TOKEN',
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'VERCEL',
];

// Every server module keeps hidden state (cache, report cells, rate counters), so each test starts from zero.
// The real modules are loaded lazily, and with importActual, so a test file's own vi.mock of them still wins for that file.
beforeEach(async () => {
  const [cache, limits, store] = await Promise.all([
    vi.importActual<typeof import('./platform/cache.ts')>('./platform/cache.ts'),
    vi.importActual<typeof import('./platform/limits.ts')>('./platform/limits.ts'),
    vi.importActual<typeof import('./services/store.ts')>('./services/store.ts'),
  ]);
  cache.clearCache();
  limits.resetForTests();
  store.resetForTests();
  for (const name of SERVER_ENV) vi.stubEnv(name, undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
