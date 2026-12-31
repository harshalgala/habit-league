import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { radius, useColors } from '@/theme';

type Props = { children: ReactNode; onClose: () => void; label?: string; labelledBy?: string; describedBy?: string; role?: 'dialog' | 'alertdialog' };

// The router switches off the page underneath before a sheet opens, so the browser no longer knows where the focus was.
let last: HTMLElement | null = null;
document.addEventListener('focusin', ({ target }) => {
  if (target instanceof HTMLElement && !target.closest('dialog')) last = target;
});
const giveFocusBack = () => {
  if (document.activeElement === document.body && last?.isConnected) last.focus({ preventScroll: true });
};

/**
 * The browser's own modal dialog. It keeps the keyboard inside, closes on Escape
 * and hides the page behind from screen readers.
 */
export function TopLayer({ children, onClose, label, labelledBy, describedBy, role }: Props) {
  const colors = useColors();
  const ref = useRef<HTMLDialogElement>(null);
  // A layout effect closes it while it is still on the page, which is what lets the browser return the focus within a sheet.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // A question starts on its first button, so Enter answers it. A sheet starts on itself, so its name is read out first.
    if (role !== 'alertdialog') dialog?.focus();
    return () => {
      dialog?.close();
      // Once the page underneath is switched on again.
      setTimeout(giveFocusBack, 50);
    };
  }, [role]);
  return (
    <dialog
      ref={ref}
      className="top-layer"
      role={role}
      tabIndex={-1}
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Only the backdrop: a click inside lands on something in the dialog.
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      style={{ backgroundColor: role === 'alertdialog' ? colors.surface : colors.background, color: colors.text, borderRadius: radius.lg, border: `1px solid ${colors.line}` }}>
      {children}
    </dialog>
  );
}
