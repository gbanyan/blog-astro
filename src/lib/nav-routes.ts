/**
 * Active-state matching for the header navigation. Paths are compared
 * without locale prefix, query/hash, or trailing slash, so `/en/blog/x`
 * keeps the (localized) Blog link active.
 */
export function normalizeRoutePath(path: string): string {
  return (
    path
      .split(/[?#]/, 1)[0]
      .replace(/^\/(?:zh-TW|en)(?=\/|$)/, '')
      .replace(/\/$/, '') || '/'
  );
}

/** `href` is the current route or one of its ancestors (home matches only itself). */
export function isRouteActive(currentPath: string, href?: string): boolean {
  if (!href) return false;
  const current = normalizeRoutePath(currentPath);
  const target = normalizeRoutePath(href);
  return target === '/' ? current === '/' : current === target || current.startsWith(`${target}/`);
}

/** `page` for the current route, `location` for an ancestor section. */
export function ariaCurrentFor(currentPath: string, href?: string): 'page' | 'location' | undefined {
  if (!href) return undefined;
  if (normalizeRoutePath(currentPath) === normalizeRoutePath(href)) return 'page';
  return isRouteActive(currentPath, href) ? 'location' : undefined;
}
