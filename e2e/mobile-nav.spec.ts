import { expect, test } from '@playwright/test';
import { MOBILE, focusedLabel, hydrated, isOpen } from './helpers';

test.use({ viewport: MOBILE });

test.describe('mobile navigation dialog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/blog');
    await hydrated(page, 'nav-menu', 'site-header-search');
  });

  test('opens as a native modal, traps focus and closes with Escape', async ({ page }) => {
    const trigger = page.locator('button[aria-controls$="-mobile-navigation"]');
    const dialog = page.locator('dialog[id$="-mobile-navigation"]');
    await expect(dialog).toBeHidden();

    await trigger.click();
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((d) => d.matches(':modal'))).toBe(true);
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    // autofocus lands on the close button.
    expect(await focusedLabel(page)).toBe(await dialog.locator('button[aria-label]').first().getAttribute('aria-label'));
    // The current section is marked in the dialog's list.
    await expect(dialog.locator('a[aria-current="page"]')).toHaveAttribute('href', '/blog');

    for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('dialog')))).toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });

  test('does not lock body scroll by mutating <body>', async ({ page }) => {
    await page.locator('button[aria-controls$="-mobile-navigation"]').click();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  });

  test('closes at the desktop breakpoint and moves focus to #main', async ({ page }) => {
    await page.locator('button[aria-controls$="-mobile-navigation"]').click();
    const dialog = page.locator('dialog[id$="-mobile-navigation"]');
    await expect(dialog).toBeVisible();
    await page.setViewportSize({ width: 1500, height: 900 });
    await expect.poll(() => isOpen(dialog)).toBe(false);
    await expect(page.locator('#main')).toBeFocused();
  });

  test('Cmd/Ctrl+K closes the open nav and focuses search', async ({ page }) => {
    await page.locator('button[aria-controls$="-mobile-navigation"]').click();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.locator('[cmdk-input]')).toBeFocused();
    await expect(page.locator('dialog:modal')).toHaveCount(0);
  });
});
