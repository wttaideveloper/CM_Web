"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

/** Props for a keyboard-accessible financial confirmation dialog. */
export interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  layer?: "default" | "nested";
}

/** Accessible confirmation dialog for financial, legal, and destructive actions. */
export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  pending = false,
  error = null,
  onConfirm,
  onCancel,
  layer = "default",
}: ConfirmationDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => cancelRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pending) {
        event.preventDefault();
        onCancel();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      previous?.focus();
    };
  }, [open, pending, onCancel]);

  if (!open) return null;

  const content = (
    <div className={`fixed inset-0 ${layer === "nested" ? "z-[100]" : "z-50"} flex items-center justify-center bg-[#06201c]/40 p-4`} role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !pending) onCancel();
    }}>
      <div ref={dialogRef} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className="w-full max-w-md rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-2xl sm:p-6">
        <h2 id={titleId} className="text-lg font-bold text-[#06201c]">{title}</h2>
        <p id={descriptionId} className="mt-2 text-sm leading-6 text-[#52736a]">{description}</p>
        {error ? <p role="alert" className="mt-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#b42318]">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-2">
          <button ref={cancelRef} type="button" disabled={pending} onClick={onCancel} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d] disabled:opacity-50">{cancelLabel}</button>
          <button type="button" disabled={pending} onClick={onConfirm} className={`rounded-full px-4 py-2 text-sm font-bold text-white disabled:opacity-60 ${destructive ? "bg-[#b42318] hover:bg-[#922018]" : "bg-[#1f6a58] hover:bg-[#175245]"}`}>{pending ? "Processing..." : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
  return layer === "nested" && typeof document !== "undefined" ? createPortal(content, document.body) : content;
}

export default ConfirmationDialog;
