import { expect, test } from '@playwright/test';

const asciiRows = '[data-terminal-content] .whitespace-pre > div';
const playedFlag = () => sessionStorage.getItem('home-intro-played');

test('first visit types the intro from scratch to the full ASCII art', async ({ page }) => {
  await page.goto('/');
  // The server-rendered final frame is replaced by an empty terminal while
  // the Matrix intro runs, then the text is typed in.
  await expect.poll(() => page.locator(asciiRows).count()).toBe(0);
  await expect.poll(() => page.evaluate(playedFlag), { timeout: 15_000 }).toBe('1');

  // Every line of the art, in order (a previous bug dropped the first one
  // and appended an empty row).
  const rows = await page.locator(asciiRows).allTextContents();
  expect(rows).toHaveLength(5);
  expect(rows[0].trim()).toBe('/\\     /\\');
  expect(rows.every((row) => row.trim().length > 0)).toBe(true);

  // The finished prompt cursor does not animate indefinitely.
  const promptCursor = page.locator('[data-terminal-content] > div:last-child > span').last();
  await expect(promptCursor).toHaveClass(/border-l-2/);
  await expect(promptCursor).not.toHaveClass(/animate-pulse/);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('shows the finished terminal without playing the intro', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator(asciiRows)).toHaveCount(5);
    await page.waitForTimeout(500);
    await expect(page.locator(asciiRows)).toHaveCount(5);
    expect(await page.evaluate(playedFlag)).toBeNull();
  });
});
