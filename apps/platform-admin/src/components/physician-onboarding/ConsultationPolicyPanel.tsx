"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog } from "@ihp/ui";
import {
  physicianQueryKeys,
  platformAdminPhysicianService,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import type { FreeConsultationCount } from "@ihp/physician-onboarding/types";
import { PhysicianSetupQueryError } from "./PhysicianSetupQueryError";

/** Configures the platform-wide free consultation allowance. */
export function ConsultationPolicyPanel() {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<FreeConsultationCount | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const policyQuery = useQuery({
    queryKey: physicianQueryKeys.consultationPolicy,
    queryFn: () => platformAdminPhysicianService.getConsultationPolicy(),
  });
  const mutation = useMutation({
    mutationFn: (count: FreeConsultationCount) =>
      platformAdminPhysicianService.updateConsultationPolicy({
        free_consultations: count,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(physicianQueryKeys.consultationPolicy, updated);
      setSelected(null);
      setConfirmOpen(false);
      setError(null);
      setNotice(t("setup.policySaved"));
    },
    onError: (caught) =>
      setError(
        caught instanceof PhysicianServiceError
          ? caught.message
          : t("errors.generic"),
      ),
  });

  if (policyQuery.isLoading) {
    return <div className="h-28 animate-pulse rounded-2xl bg-[#f0f5f2]" />;
  }
  if (policyQuery.isError) {
    return (
      <PhysicianSetupQueryError onRetry={() => void policyQuery.refetch()} />
    );
  }

  const activeValue =
    selected ?? policyQuery.data?.free_consultations ?? 1;
  return (
    <section className="space-y-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="text-lg font-semibold text-[#06201c]">
          {t("setup.policyTitle")}
        </h2>
        <p className="text-sm text-[#52736a]">{t("setup.policyDesc")}</p>
      </div>
      {notice ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {([0, 1, 2] as FreeConsultationCount[]).map((count) => (
          <button
            key={count}
            type="button"
            disabled={mutation.isPending}
            onClick={() => {
              setSelected(count);
              setError(null);
              setNotice(null);
            }}
            className={`rounded-xl border px-4 py-2 text-sm font-medium transition disabled:opacity-50 ${
              activeValue === count
                ? "border-[#1f6a58] bg-[#1f6a58] text-white"
                : "border-[#e1ebe6] bg-white text-[#06201c] hover:border-[#9cc9b6]"
            }`}
          >
            {t("setup.freeVisitsCount", { count })}
          </button>
        ))}
      </div>
      <p className="text-xs text-[#52736a]">{t("setup.help.policyOptions")}</p>
      <div className="space-y-1">
        <button
          type="button"
          disabled={
            selected === null ||
            selected === policyQuery.data?.free_consultations ||
            mutation.isPending
          }
          onClick={() => setConfirmOpen(true)}
          className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
        >
          {t("setup.savePolicy")}
        </button>
        <p className="text-xs text-[#52736a]">{t("setup.help.savePolicy")}</p>
      </div>
      <ConfirmationDialog
        open={confirmOpen}
        title={t("confirm.savePolicy.title")}
        description={t("confirm.savePolicy.description")}
        confirmLabel={t("confirm.savePolicy.confirmLabel")}
        cancelLabel={t("common.cancel")}
        error={error}
        pending={mutation.isPending}
        onCancel={() => {
          setConfirmOpen(false);
          setError(null);
        }}
        onConfirm={() => selected !== null && mutation.mutate(activeValue)}
      />
    </section>
  );
}
