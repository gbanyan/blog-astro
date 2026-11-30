import { expect, type Locator, type Page } from '@playwright/test';

export const MOBILE = { width: 390, height: 800 };

/**
 * Wait until the named islands have hydrated (Astro drops `ssr` then).
 * `client:visible` islands below the fold only hydrate once scrolled to,
 * so name the ones the test uses.
 */
export async function hydrated(page: Page, ...components: string[]) {
  for (const name of components) {
    await expect(page.locator(`astro-island[component-url*="/${name}."]`).first()).not.toHaveAttribute('ssr', /.*/);
  }
}

/** Accessible label (or id / tag) of the focused element. */
export function focusedLabel(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return el ? el.getAttribute('aria-label') || el.id || el.tagName : null;
  });
}

/** Whether a <dialog> locator is open (native `open` state, not visibility). */
export function isOpen(dialog: Locator) {
  return dialog.evaluate((d) => (d as HTMLDialogElement).open);
}
