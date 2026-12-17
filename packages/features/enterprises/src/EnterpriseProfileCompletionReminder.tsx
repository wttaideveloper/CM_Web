"use client";

import React, { useEffect, useRef } from "react";

import type { EnterpriseProfileField } from "./enterprise-profile-completion";

export type EnterpriseProfileCompletionReminderCopy = {
  title: string;
  description: string;
  missingLabel: string;
  fieldLabels: Record<EnterpriseProfileField, string>;
  edit: string;
  maybeLater: string;
};

type EnterpriseProfileCompletionReminderProps = {
  missingFields: readonly EnterpriseProfileField[];
  copy: EnterpriseProfileCompletionReminderCopy;
  onEdit: () => void;
  onDismiss: () => void;
};

/** Displays the optional profile completion reminder for an authorized Enterprise editor. */
export function EnterpriseProfileCompletionReminder({
  missingFields,
  copy,
  onEdit,
  onDismiss,
}: EnterpriseProfileCompletionReminderProps) {
  const dismissRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    dismissRef.current?.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#06201c]/35 p-0 sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onDismiss(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="enterprise-profile-reminder-title" aria-describedby="enterprise-profile-reminder-description" className="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <h2 id="enterprise-profile-reminder-title" className="text-xl font-bold text-[#06201c]">{copy.title}</h2>
        <p id="enterprise-profile-reminder-description" className="mt-2 text-sm leading-6 text-[#52736a]">{copy.description}</p>
        <div className="mt-4 rounded-xl bg-[#f4faf7] p-4">
          <p className="text-sm font-bold text-[#31594d]">{copy.missingLabel}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#52736a]">
            {missingFields.map((field) => <li key={field}>{copy.fieldLabels[field]}</li>)}
          </ul>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button ref={dismissRef} type="button" onClick={onDismiss} className="h-11 rounded-full border border-[#d7e5df] px-5 text-sm font-semibold text-[#52736a]">{copy.maybeLater}</button>
          <button type="button" onClick={onEdit} className="h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white">{copy.edit}</button>
        </div>
      </section>
    </div>
  );
}
