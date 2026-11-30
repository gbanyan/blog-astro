import { describe, expect, it } from 'vitest';
import { escapeHtml, highlightPlain, localizeInternalUrl } from '../search-results';

describe('escapeHtml', () => {
  it('escapes markup and quotes', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });
});

describe('highlightPlain', () => {
  it('marks every query term case-insensitively, after escaping', () => {
    expect(highlightPlain('Astro <b> astro', ' astro  b ')).toBe(
      '<mark>Astro</mark> &lt;<mark>b</mark>&gt; <mark>astro</mark>'
    );
  });
  it('treats regex metacharacters literally', () => {
    expect(highlightPlain('a.b axb (c)', 'a.b (c)')).toBe('<mark>a.b</mark> axb <mark>(c)</mark>');
  });
  it('returns escaped text for an empty query', () => {
    expect(highlightPlain('<x>', '   ')).toBe('&lt;x&gt;');
  });
});

describe('localizeInternalUrl', () => {
  const cases: [string, 'zh-TW' | 'en', string][] = [
    ['/', 'zh-TW', '/'],
    ['/', 'en', '/en'],
    ['/en', 'zh-TW', '/'],
    ['/en/', 'en', '/en'],
    ['/blog/x/', 'zh-TW', '/blog/x'],
    ['/blog/x/', 'en', '/en/blog/x'],
    ['/en/blog/x/', 'zh-TW', '/blog/x'],
    ['/en/blog/x', 'en', '/en/blog/x'],
    ['/english-notes', 'en', '/en/english-notes'],
    ['/english-notes', 'zh-TW', '/english-notes'],
    ['https://example.com/a/', 'en', 'https://example.com/a/'],
    ['//cdn.example.com/a', 'en', '//cdn.example.com/a'],
  ];
  it.each(cases)('%s (%s) → %s', (url, locale, expected) => {
    expect(localizeInternalUrl(url, locale)).toBe(expected);
  });
});
