import { describe, expect, it } from 'vitest';
import { ariaCurrentFor, isRouteActive, normalizeRoutePath } from '../nav-routes';

describe('normalizeRoutePath', () => {
  it.each([
    ['/', '/'],
    ['/en', '/'],
    ['/en/', '/'],
    ['/zh-TW/blog/', '/blog'],
    ['/en/blog/x?page=2#top', '/blog/x'],
    ['/english', '/english'],
  ])('%s → %s', (input, expected) => expect(normalizeRoutePath(input)).toBe(expected));
});

describe('isRouteActive / ariaCurrentFor', () => {
  it('matches home only on home', () => {
    expect(isRouteActive('/', '/')).toBe(true);
    expect(isRouteActive('/blog', '/')).toBe(false);
    expect(isRouteActive('/en', '/en')).toBe(true);
  });
  it('matches a section and its descendants, not prefixes', () => {
    expect(isRouteActive('/en/blog/post', '/en/blog')).toBe(true);
    expect(isRouteActive('/blogroll', '/blog')).toBe(false);
    expect(isRouteActive('/blog', undefined)).toBe(false);
  });
  it('reports page vs location', () => {
    expect(ariaCurrentFor('/tags', '/tags')).toBe('page');
    expect(ariaCurrentFor('/tags/x', '/tags')).toBe('location');
    expect(ariaCurrentFor('/blog', '/tags')).toBeUndefined();
    expect(ariaCurrentFor('/blog', undefined)).toBeUndefined();
  });
});
