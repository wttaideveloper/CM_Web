"use client";

import { useState } from "react";
import { REJECT_REASON_MAX, REJECT_REASON_MIN, isRejectReasonValid } from "./product-order-ui";

export interface ReasonDialogModalProps {
  title: string;
  description: string;
  placeholder: string;
  confirmLabel: string;
  busy: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}

export function ReasonDialogModal({
  title,
  description,
  placeholder,
  confirmLabel,
  busy,
  onClose,
  onSubmit,
}: ReasonDialogModalProps) {
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();
  const valid = isRejectReasonValid(reason);
  const tooShort = trimmed.length > 0 && trimmed.length < REJECT_REASON_MIN;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06201c]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reason-dialog-title"
      onClick={onClose}
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h2 id="reason-dialog-title" className="text-lg font-bold text-[#06201c]">
          {title}
        </h2>
        <p className="mt-1 text-sm text-[#52736a]">{description}</p>

        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid || busy) return;
            onSubmit(trimmed);
          }}
        >
          <label className="block text-sm font-semibold text-[#06201c]">
            Reason
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              maxLength={REJECT_REASON_MAX}
              aria-invalid={tooShort}
              aria-describedby="reason-dialog-help"
              className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-[#06201c] outline-none focus:ring-2 focus:ring-[#1f6a58]/15 ${
                tooShort ? "border-[#b42318]" : "border-[#d7e5df] focus:border-[#1f6a58]"
              }`}
              placeholder={placeholder}
            />
          </label>
          <div id="reason-dialog-help" className="mt-1 flex items-center justify-between gap-3 text-xs">
            <span className={tooShort ? "text-[#b42318]" : "text-[#7f9d94]"}>
              {tooShort
                ? `Enter at least ${REJECT_REASON_MIN} characters.`
                : `${REJECT_REASON_MIN}–${REJECT_REASON_MAX} characters.`}
            </span>
            <span className="shrink-0 text-[#7f9d94]">
              {trimmed.length}/{REJECT_REASON_MAX}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 items-center rounded-full border border-[#d7e5df] px-5 text-sm font-bold text-[#52736a] hover:bg-[#f4faf7]"
            >
              Go Back
            </button>
            <button
              type="submit"
              disabled={!valid || busy}
              className="inline-flex h-11 items-center rounded-full bg-[#b42318] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#961d14] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Saving..." : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
