import { useId } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import { FiX } from 'react-icons/fi';
import { autofocusRef, useNativeModal } from '@/lib/use-native-modal';

/** Open/close slide duration (matches `.modal-sheet` in widgets.css); callers that wait for the close animation use it too. */
export const DRAWER_TRANSITION_MS = 300;

interface MobileDrawerProps {
  open: boolean;
  mounted: boolean;
  id: string;
  onClose: () => void;
  title: string;
  icon: React.ReactNode;
  closeLabel: string;
  /** 'right' renders a slide-over from the right; 'bottom' renders a bottom sheet. */
  side?: 'right' | 'bottom';
  children: React.ReactNode;
}

/**
 * Shared mobile drawer: a native modal `<dialog>` (top layer, dimmed
 * `::backdrop`, light dismiss) portaled to `<body>`. The
 * `open`/`mounted`/`onClose` trio comes from `useDrawer`, so callers only
 * supply the content.
 */
export function MobileDrawer({
  open,
  mounted,
  id,
  onClose,
  title,
  icon,
  closeLabel,
  side = 'right',
  children,
}: MobileDrawerProps) {
  const titleId = useId();
  const { dialogRef, dialogProps } = useNativeModal(open && mounted, onClose, { lightDismiss: true });

  if (!mounted) return null;

  return createPortal(
    <dialog
      ref={dialogRef}
      id={id}
      aria-labelledby={titleId}
      className={clsx(
        'modal-sheet modal-sheet-dim flex-col border-0 bg-white/95 shadow-2xl backdrop-blur-xl open:flex dark:bg-slate-900/95',
        side === 'right'
          ? 'modal-sheet-right inset-y-0 right-0 left-auto h-full w-full max-w-sm rounded-l-2xl border-l border-white/20 dark:border-white/10'
          : 'modal-sheet-bottom inset-x-0 top-auto bottom-0 w-full max-h-[85vh] rounded-t-2xl border-t border-white/20 dark:border-white/10'
      )}
      {...dialogProps}
    >
      <div className="flex items-center justify-between border-b border-slate-200/50 px-6 py-4 dark:border-slate-700/50">
        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
          <span aria-hidden="true">{icon}</span>
          <span id={titleId}>{title}</span>
        </div>
        <button
          type="button"
          ref={autofocusRef}
          onClick={onClose}
          className="-my-[9px] -mr-[9px] inline-flex h-[44px] w-[44px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-accent-textDark"
          aria-label={closeLabel}
        >
          <FiX className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="scroll-panel min-h-0 flex-1 px-6 py-6">{children}</div>
    </dialog>,
    document.body
  );
}
