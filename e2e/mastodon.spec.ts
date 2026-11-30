import { expect, test, type Route } from '@playwright/test';

/** Mastodon API responses for the sidebar widget (no live instance needed). */
const status = (id: string, content: string, media: object[]) => ({
  id,
  url: `https://example.social/@someone/${id}`,
  created_at: new Date().toISOString(),
  content,
  reblog: null,
  language: 'en',
  media_attachments: media,
});

const STATUSES = [
  status('1', '<p>with a looping gif</p>', [
    { id: 'g', type: 'gifv', url: 'https://example.invalid/a.mp4', preview_url: 'https://example.invalid/a.png', description: 'loop' },
  ]),
  status('2', '', [
    { id: 'i', type: 'image', url: 'https://example.invalid/b.png', preview_url: 'https://example.invalid/b.png', description: 'only media' },
  ]),
  status('3', '<p>with a video</p>', [
    { id: 'v', type: 'video', url: 'https://example.invalid/c.mp4', preview_url: null, description: null },
  ]),
];

test.use({ viewport: { width: 1700, height: 1100 } });

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/accounts/lookup*', (route: Route) => route.fulfill({ json: { id: '1' } }));
  await page.route('**/api/v1/accounts/*/statuses*', (route: Route) => route.fulfill({ json: STATUSES }));
  await page.route('https://example.invalid/**', (route: Route) => route.fulfill({ status: 204 }));
});

test('media is never nested in links; each status has exactly one link', async ({ page }) => {
  await page.goto('/blog');
  const widget = page.locator('astro-island[component-url*="mastodon-feed"]');
  test.skip((await widget.count()) === 0, 'Mastodon widget not configured (PUBLIC_MASTODON_URL unset)');
  await widget.scrollIntoViewIfNeeded();
  const articles = widget.locator('article');
  await expect(articles).toHaveCount(STATUSES.length);

  for (const article of await articles.all()) {
    await expect(article.locator('a')).toHaveCount(1);
    await expect(article.locator('a video, a img')).toHaveCount(0);
    expect((await article.locator('a').innerText()).trim()).not.toBe('');
  }
});

test('gifv loops are pausable; videos preload metadata only', async ({ page }) => {
  await page.goto('/blog');
  const widget = page.locator('astro-island[component-url*="mastodon-feed"]');
  test.skip((await widget.count()) === 0, 'Mastodon widget not configured (PUBLIC_MASTODON_URL unset)');
  await widget.scrollIntoViewIfNeeded();
  const videos = widget.locator('video');
  await expect(videos).toHaveCount(2);
  const [gifv, video] = await videos.evaluateAll((els) =>
    (els as HTMLVideoElement[]).map((v) => ({ controls: v.controls, autoplay: v.autoplay, loop: v.loop, preload: v.getAttribute('preload') }))
  );
  expect(gifv).toEqual({ controls: true, autoplay: true, loop: true, preload: null });
  expect(video).toEqual({ controls: true, autoplay: false, loop: false, preload: 'metadata' });
});
