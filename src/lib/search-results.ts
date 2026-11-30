import type { SupportedLocale } from './locale-switcher';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Highlight query terms in plain text; returns safe HTML. */
export function highlightPlain(text: string, query: string): string {
  const escaped = escapeHtml(text);
  const terms = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (terms.length === 0) return escaped;
  const re = new RegExp(`(${terms.join('|')})`, 'gi');
  return escaped.replace(re, '<mark>$1</mark>');
}

/**
 * Map an internal URL (a Pagefind result or a quick action) into the
 * visitor's locale section; external URLs pass through unchanged.
 */
export function localizeInternalUrl(rawUrl: string, locale: SupportedLocale): string {
  if (!rawUrl.startsWith('/') || rawUrl.startsWith('//')) return rawUrl;
  // Pagefind indexes directory output (`/blog/x/`); canonical URLs have no
  // trailing slash, and the slashed form costs a redirect on every click.
  const url = rawUrl.length > 1 ? rawUrl.replace(/\/+$/, '') : rawUrl;
  const isEnglish = url === '/en' || url.startsWith('/en/');
  const unprefixed = url === '/en' ? '/' : isEnglish ? url.slice('/en'.length) : url;

  if (locale === 'en') {
    if (isEnglish) return url;
    return unprefixed === '/' ? '/en' : `/en${unprefixed}`;
  }
  return unprefixed || '/';
}
