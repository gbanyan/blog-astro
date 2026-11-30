import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

/**
 * Marks the control a modal `<dialog>` focuses when it opens. React does not
 * render `autoFocus` as an attribute (it calls focus() on mount instead),
 * and `showModal()` looks for the attribute.
 */
export const autofocusRef = (element: HTMLElement | null) => {
  element?.setAttribute('autofocus', '');
};

/** A press on the dialog's own box outside its content rect, i.e. on ::backdrop. */
function isBackdropEvent(event: PointerEvent<HTMLDialogElement> | MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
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
 * sync (`onClose` runs when the dialog closes, including native closes).
 * Pass `open` only once the dialog element is mounted.
 *
 * `lightDismiss` closes on a press and release on the backdrop: natively via
 * `closedby="any"`, with a click fallback where that is unsupported
 * (Safari). The fallback closes on `click`, not `pointerup`, so a touch's
 * synthesized click cannot land on the page once the backdrop is gone.
 */
export function useNativeModal(open: boolean, onClose: () => void, { lightDismiss = false } = {}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const focusFrame = useRef(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog?.isConnected) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => () => cancelAnimationFrame(focusFrame.current), []);

  const handleClose = () => {
    // A close event queued before a quick reopen must not close it again.
    if (dialogRef.current?.open) return;
    onClose();
    // The browser returns focus to the opener, but that may be hidden by now
    // (the viewport reached the desktop layout, where the trigger is
    // display:none). Focus then stays in the dialog while its exit transition
    // runs and drops to <body> after it; move it to the main landmark instead.
    cancelAnimationFrame(focusFrame.current);
    focusFrame.current = requestAnimationFrame(() => {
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
          pressedBackdrop.current = !('closedBy' in HTMLDialogElement.prototype) && isBackdropEvent(event);
        },
        onClick: (event: MouseEvent<HTMLDialogElement>) => {
          if (pressedBackdrop.current && isBackdropEvent(event)) onClose();
          pressedBackdrop.current = false;
        },
      }
    : {};

  return { dialogRef, dialogProps: { onClose: handleClose, ...dismissProps } };
}
