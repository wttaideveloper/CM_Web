"use client";

import React from "react";

import { providerServiceCopy } from "../provider-service-copy.en";

/** Shows the future session actions while keeping all provider booking mutations disabled. */
export default function ProviderSessionActionsPanel({
  allowedStatuses = [],
}: {
  allowedStatuses?: readonly string[];
}) {
  const copy = providerServiceCopy.experience.bookings.actions;
  const allowed = new Set(allowedStatuses);

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5" aria-labelledby="provider-session-actions-title">
      <h3 id="provider-session-actions-title" className="text-lg font-bold text-[#06201c]">{copy.title}</h3>
      <p className="mt-2 text-sm text-[#52736a]">{copy.description}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled aria-disabled={!allowed.has("in_progress")} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#52736a] opacity-50">{copy.start}</button>
        <button type="button" disabled aria-disabled={!allowed.has("completed")} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#52736a] opacity-50">{copy.complete}</button>
        <button type="button" disabled aria-disabled={!allowed.has("no_show")} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#52736a] opacity-50">{copy.noShow}</button>
      </div>
    </section>
  );
}
