import { expect, test } from '@playwright/test';
import { MOBILE, focusedLabel, hydrated, isOpen } from './helpers';

test.use({ viewport: MOBILE });

test.describe('sidebar drawer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/blog');
    await hydrated(page, 'sidebar-drawer');
  });

  test('borrows the sidebar content and light-dismisses on the backdrop', async ({ page }) => {
    const trigger = page.locator('button[aria-controls="mobile-sidebar-drawer"]');
    const dialog = page.locator('dialog#mobile-sidebar-drawer');

    await trigger.click();
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((d) => d.matches(':modal'))).toBe(true);
    await expect(dialog.locator('[data-sidebar-content]')).toHaveCount(1);

    // A click inside the panel keeps it open.
    const box = (await dialog.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height - 20);
    await expect(dialog).toBeVisible();

    // A click on the dimmed backdrop (left of the panel) closes it.
    await page.mouse.click(10, MOBILE.height / 2);
    await expect.poll(() => isOpen(dialog)).toBe(false);
    await expect(trigger).toBeFocused();
    // The borrowed node goes back to the desktop aside after the slide-out.
    await expect
      .poll(() => page.locator('[data-sidebar-content]').evaluate((el) => !el.closest('dialog')))
      .toBe(true);
  });

  test('light dismiss falls back to a click handler without closedby (Safari)', async ({ page }) => {
    await page.evaluate(() => {
      delete (HTMLDialogElement.prototype as { closedBy?: unknown }).closedBy;
      document.querySelectorAll('dialog[closedby]').forEach((d) => d.removeAttribute('closedby'));
    });
    const dialog = page.locator('dialog#mobile-sidebar-drawer');
    await page.locator('button[aria-controls="mobile-sidebar-drawer"]').click();
    await expect(dialog).toBeVisible();
    await expect(dialog).not.toHaveAttribute('closedby', /.*/);
    await page.mouse.click(10, MOBILE.height / 2);
    await expect.poll(() => isOpen(dialog)).toBe(false);
  });

  test('Escape closes it and returns focus to the trigger', async ({ page }) => {
    const trigger = page.locator('button[aria-controls="mobile-sidebar-drawer"]');
    await trigger.click();
    expect(await focusedLabel(page)).not.toBe(await trigger.getAttribute('aria-label'));
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog#mobile-sidebar-drawer')).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});

test('post TOC drawer closes on a link and scrolls to the heading', async ({ page }) => {
  await page.goto('/blog/ai-taste-llm-data-shadow');
  await hydrated(page, 'post-layout-toc');
  const dialog = page.locator('dialog#mobile-post-toc');
  await page.locator('button[aria-controls="mobile-post-toc"]').click();
  await expect(dialog).toBeVisible();
  const link = dialog.locator('a').nth(2);
  const hash = await link.getAttribute('href');
  await link.click();
  await expect.poll(() => isOpen(dialog)).toBe(false);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  expect(decodeURIComponent(new URL(page.url()).hash)).toBe(decodeURIComponent(hash!));
});
