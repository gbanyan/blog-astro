import { useSyncExternalStore } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(callback: () => void) {
  const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  mediaQuery.addEventListener('change', callback);
  return () => mediaQuery.removeEventListener('change', callback);
}

function getSnapshot() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * Live `prefers-reduced-motion` flag. `serverValue` is what the server
 * render and hydration observe, so callers pick the safe default for their
 * markup (e.g. `true` keeps videos from autoplaying before hydration).
 */
export function useReducedMotion(serverValue: boolean): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverValue);
}
