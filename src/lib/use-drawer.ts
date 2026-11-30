import { useEffect, useState } from 'react';
import { useMounted } from './use-mounted';

/** Drawers are mobile-only; from this width the desktop layout shows. */
export const DRAWER_DESKTOP_QUERY = '(min-width: 64rem)'; // Tailwind v4 `lg` (rem follows the user's font size)

/**
 * Shared mobile-drawer state: `open` flag and `mounted` (needed because the
 * drawer is rendered via `createPortal(document.body)`, which is unavailable
 * during SSR). The drawer closes at the desktop breakpoint, where its trigger
 * is hidden and an open modal would still block the page.
 */
export function useDrawer() {
  const [open, setOpen] = useState(false);
  const mounted = useMounted();

  useEffect(() => {
    const desktop = window.matchMedia(DRAWER_DESKTOP_QUERY);
    const onChange = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener('change', onChange);
    return () => desktop.removeEventListener('change', onChange);
  }, []);

  return { open, setOpen, mounted };
}
