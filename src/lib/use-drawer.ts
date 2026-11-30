import { useEffect, useState } from 'react';
import { useMounted } from './use-mounted';

/** Lock body scroll while `locked`, and restore it on unmount. */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    document.body.style.overflow = locked ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [locked]);
}

/**
 * Shared mobile-drawer state: `open` flag, `mounted` (needed because the
 * drawer is rendered via `createPortal(document.body)` which is unavailable
 * during SSR), and the body overflow-lock effect.
 *
 * Extracted from `sidebar-layout` / `post-layout` so the duplicated drawer
 * boilerplate lives in one place (TARGET #3).
 */
export function useDrawer() {
  const [open, setOpen] = useState(false);
  const mounted = useMounted();

  useBodyScrollLock(open);

  return { open, setOpen, mounted };
}
