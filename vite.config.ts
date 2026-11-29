import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Scan only the app entry so the plant page's CDN-only `three` import is not treated as a missing dependency.
  optimizeDeps: { entries: ['index.html'] },
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
  test: {
    globals: true,
    exclude: ['**/node_modules/**', 'GitHub/**'],
    // No mock implementation, stubbed env var or stubbed global may leak from one test into the next.
    mockReset: true,
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['server/**/*.test.ts', 'shared/**/*.test.ts', 'api/**/*.test.ts'],
          setupFiles: ['server/testSetup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'jsdom',
          isolate: false,
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          setupFiles: ['src/testing/setup.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov', 'html'],
      thresholds: { statements: 98, branches: 94, functions: 98, lines: 99 },
      include: ['src/**', 'server/**', 'shared/**'],
      exclude: [
        '**/*.test.ts',
        '**/*.test.tsx',
        'server/testHelpers.ts',
        'src/testing/**',
        'src/main.tsx',
        'server/index.ts',
        'server/vercel.ts',
        'shared/types.ts',
      ],
    },
  },
});
