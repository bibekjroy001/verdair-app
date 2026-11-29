import { useEffect, type RefObject } from 'react';

type DialogRef = RefObject<HTMLElement | null>;

function useFocusRestore(isOpen: boolean, dialogRef: DialogRef) {
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement;
    dialogRef.current?.focus();
    // Give focus back to whatever opened the dialog.
    return () => (opener instanceof HTMLElement ? opener.focus() : undefined);
  }, [isOpen, dialogRef]);
}

/** Wraps Tab and Shift+Tab inside the dialog so focus cannot leave a modal. */
function trapTab(event: KeyboardEvent, dialog: HTMLElement) {
  const buttons = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled])')];
  const firstButton = buttons[0];
  const lastButton = buttons[buttons.length - 1];
  const active = document.activeElement;
  const isLeaving = event.shiftKey ? active === firstButton || active === dialog : active === lastButton;
  if (!isLeaving) return;
  event.preventDefault();
  (event.shiftKey ? lastButton : firstButton)?.focus();
}

function useDialogKeys(isOpen: boolean, onClose: () => void, dialogRef: DialogRef) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return onClose();
      if (event.key === 'Tab' && dialogRef.current) trapTab(event, dialogRef.current);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, dialogRef]);
}

/** Moves focus into the dialog, keeps it there, closes on Escape, and restores focus afterwards. */
export function useDialogFocus(isOpen: boolean, onClose: () => void, dialogRef: DialogRef) {
  useFocusRestore(isOpen, dialogRef);
  useDialogKeys(isOpen, onClose, dialogRef);
}
