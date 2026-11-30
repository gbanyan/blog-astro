import { expect, test } from '@playwright/test';
import { hydrated } from './helpers';

test.use({ viewport: { width: 1400, height: 900 } });

test('desktop dropdown: hover opens, click pins, Escape closes and refocuses, keyboard toggles', async ({ page }) => {
  await page.goto('/blog');
  await hydrated(page, 'nav-menu');
  const nav = page.locator('nav').filter({ has: page.locator('button[aria-controls*="-desktop-group-"]') });
  const trigger = nav.locator('button[aria-controls*="-desktop-group-"]').first();

  await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute('href', '/blog');

  await trigger.hover();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await trigger.click(); // a click on a hover-opened dropdown keeps it open
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});
