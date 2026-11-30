import { useEffect, useRef, type PointerEvent } from 'react';

/**
 * Marks the control a modal `<dialog>` focuses when it opens. React does not
 * render `autoFocus` as an attribute (it calls focus() on mount instead),
 * and `showModal()` looks for the attribute.
 */
export const autofocusRef = (element: HTMLElement | null) => {
  element?.setAttribute('autofocus', '');
};

function isOutside(event: PointerEvent<HTMLDialogElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/**
 * Drives a native modal `<dialog>` from React state. The browser supplies
 * the modal semantics, focus containment, inert page, Escape / back-gesture
 * dismissal and focus return; this hook only keeps `open` and the element in
 * sync (`onClose` runs for every close, including native ones).
 *
 * `lightDismiss` closes on a press and release outside the dialog box:
 * natively via `closedby="any"`, with a pointer fallback where that is
 * unsupported (Safari).
 */
export function useNativeModal(open: boolean, onClose: () => void, { lightDismiss = false } = {}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleClose = () => {
    onClose();
    // The browser returns focus to the opener, but that may be hidden by now
    // (the viewport reached the desktop layout, where the trigger is
    // display:none). Focus then stays in the dialog while its exit transition
    // runs and drops to <body> after it; move it to the main landmark instead.
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (
        !active ||
        active === document.body ||
        active.closest('dialog:not([open])') ||
        active.getClientRects().length === 0
      ) {
        document.getElementById('main')?.focus({ preventScroll: true });
      }
    });
  };

  const dismissProps = lightDismiss
    ? {
        // Newer than React's DOM typings; passed through as an attribute.
        ...({ closedby: 'any' } as Record<string, string>),
        onPointerDown: (event: PointerEvent<HTMLDialogElement>) => {
          pressedOutside.current = !('closedBy' in HTMLDialogElement.prototype) && isOutside(event);
        },
        onPointerUp: (event: PointerEvent<HTMLDialogElement>) => {
          if (pressedOutside.current && isOutside(event)) onClose();
          pressedOutside.current = false;
        },
      }
    : {};

  return { dialogRef, dialogProps: { onClose: handleClose, ...dismissProps } };
}
