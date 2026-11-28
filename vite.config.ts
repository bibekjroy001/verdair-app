import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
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
    environment: 'node',
    exclude: ['**/node_modules/**', 'GitHub/**'],
    coverage: {
      provider: 'v8',
      thresholds: { statements: 98, branches: 94, functions: 98, lines: 99 },
      include: ['src/**', 'server/**'],
      exclude: ['**/*.test.ts', '**/*.test.tsx', 'server/testHelpers.ts', 'src/tests/**', 'src/main.tsx', 'server/index.ts', 'server/vercel.ts', 'src/types.ts'],
    },
  },
})
