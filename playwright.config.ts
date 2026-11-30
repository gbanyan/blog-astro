import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests for interactive behaviour the unit tests cannot reach
 * (native <dialog> sheets, nav dropdowns, the hero intro, the Mastodon
 * widget). They run against the built site: `npm run build` first, then
 * `npm run test:e2e` (starts `astro preview` on 127.0.0.1:4329, or reuses
 * one already running there).
 *
 * Uses the installed Google Chrome by default (no browser download). Set
 * PW_CHANNEL= (empty) to use Playwright's bundled Chromium instead, after
 * `npx playwright install chromium`.
 */
const channel = process.env.PW_CHANNEL ?? 'chrome';
const PORT = 4329;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) } }],
  webServer: {
    // --ignore-lock keeps it in the foreground: when Astro detects an AI
    // agent it otherwise backgrounds the server and the command exits.
    command: `npx astro preview --port ${PORT} --host 127.0.0.1 --ignore-lock`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
