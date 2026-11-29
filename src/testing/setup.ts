import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// A site key in a developer's .env would make every request wait for a Cloudflare challenge.
beforeEach(() => {
  vi.stubEnv('VITE_TURNSTILE_SITEKEY', '');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
