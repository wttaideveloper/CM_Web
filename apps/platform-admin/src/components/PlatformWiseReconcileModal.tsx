"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { reconcileWiseSweep, type WiseSweepReconcileOutcome } from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformWiseErrorNotice from "./PlatformWiseErrorNotice";

/** Records a backend-supported reconciliation outcome for an ambiguous Wise sweep. */
export default function PlatformWiseReconcileModal({ sweepId, onClose }: { sweepId: string; onClose: () => void }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState<WiseSweepReconcileOutcome>("completed");
  const [note, setNote] = useState("");
  const [movementId, setMovementId] = useState("");
  const mutation = useMutation({
    mutationFn: () => reconcileWiseSweep(sweepId, {
      outcome,
      note: note.trim(),
      ...(movementId.trim() ? { wise_movement_id: movementId.trim() } : {}),
    }, platformCommerceRequest),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "wise", "sweeps"] }),
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "wise", "sweep", sweepId] }),
      ]);
      onClose();
    },
  });
  const valid = note.trim().length >= 3 && note.trim().length <= 255 && movementId.trim().length <= 40;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06201c]/50 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="wise-reconcile-title" className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
        <h2 id="wise-reconcile-title" className="text-lg font-bold text-[#06201c]">{t("commerceWise.reconcile.title")}</h2>
        <form className="mt-4 space-y-3" onSubmit={(event) => { event.preventDefault(); if (valid) mutation.mutate(); }}>
          <label className="block text-sm font-semibold text-[#31594d]">
            {t("commerceWise.reconcile.outcome")}
            <select value={outcome} onChange={(event) => setOutcome(event.target.value as WiseSweepReconcileOutcome)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c]">
              <option value="completed">{t("commerceWise.reconcile.completed")}</option>
              <option value="failed">{t("commerceWise.reconcile.failed")}</option>
              <option value="cancelled">{t("commerceWise.reconcile.cancelled")}</option>
              <option value="reversed">{t("commerceWise.reconcile.reversed")}</option>
            </select>
          </label>
          <label className="block text-sm font-semibold text-[#31594d]">
            {t("commerceWise.reconcile.note")}
            <textarea value={note} onChange={(event) => setNote(event.target.value)} minLength={3} maxLength={255} required rows={4} placeholder={t("commerceWise.reconcile.notePlaceholder")} className="mt-1 w-full rounded-xl border border-[#d7e5df] p-3 text-sm text-[#06201c]" />
          </label>
          <label className="block text-sm font-semibold text-[#31594d]">
            {t("commerceWise.reconcile.movementId")}
            <input value={movementId} onChange={(event) => setMovementId(event.target.value)} maxLength={40} placeholder={t("commerceWise.reconcile.movementIdPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]" />
          </label>
          {!valid && (note || movementId) ? <p role="alert" className="text-sm text-[#9c2f24]">{t("commerceWise.reconcile.invalid")}</p> : null}
          {mutation.isError ? <PlatformWiseErrorNotice error={mutation.error} /> : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={!valid || mutation.isPending} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45">{mutation.isPending ? t("commerceWise.reconcile.saving") : t("commerceWise.reconcile.submit")}</button>
            <button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58]">{t("commerceWise.reconcile.cancel")}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
