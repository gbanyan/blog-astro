import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    // Agent worktrees under .claude/ carry their own copies of the tests.
    // e2e/ holds Playwright browser tests (npm run test:e2e).
    exclude: [...configDefaults.exclude, '.claude/**', 'e2e/**'],
  },
});
