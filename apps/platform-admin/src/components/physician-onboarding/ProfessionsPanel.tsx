"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, StatusPill } from "@ihp/ui";
import {
  physicianQueryKeys,
  platformAdminPhysicianService,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import type { ProfessionConfig } from "@ihp/physician-onboarding/types";
import { PhysicianSetupQueryError } from "./PhysicianSetupQueryError";

/** Configures which professions are available and their credential tracks. */
export function ProfessionsPanel() {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<ProfessionConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const query = useQuery({
    queryKey: physicianQueryKeys.professions(true),
    queryFn: () => platformAdminPhysicianService.getProfessions(true),
  });
  const mutation = useMutation({
    mutationFn: (profession: ProfessionConfig) =>
      platformAdminPhysicianService.updateProfession(profession.code, {
        label: profession.label,
        requires_credentials: profession.requires_credentials,
        active: profession.active,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["physician-professions"],
      });
      setPending(null);
      setError(null);
      setNotice(t("setup.professionSaved"));
    },
    onError: (caught) =>
      setError(
        caught instanceof PhysicianServiceError
          ? caught.message
          : t("errors.generic"),
      ),
  });

  if (query.isLoading) {
    return <div className="h-48 animate-pulse rounded-2xl bg-[#f0f5f2]" />;
  }
  if (query.isError) {
    return <PhysicianSetupQueryError onRetry={() => void query.refetch()} />;
  }

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-[#06201c]">
          {t("setup.professionsTitle")}
        </h2>
        <p className="text-xs text-[#52736a]">
          {t("setup.help.professionsTable")}
        </p>
      </div>
      {notice ? (
        <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}
      {(query.data ?? []).length === 0 ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {t("setup.noProfessions")}
        </p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="border-b border-[#e1ebe6] text-[#52736a]">
            <tr>
              <th className="py-2">{t("setup.professionName")}</th>
              <th>{t("setup.professionCode")}</th>
              <th>{t("setup.requiresCredentials")}</th>
              <th>{t("common.active")}</th>
            </tr>
          </thead>
          <tbody>
            {(query.data ?? []).map((profession) => (
              <tr
                key={profession.code}
                className="border-b border-[#e1ebe6] last:border-none"
              >
                <td className="py-3 font-medium">{profession.label}</td>
                <td className="font-mono text-xs">{profession.code}</td>
                <td>
                  <div className="space-y-1 py-1">
                    <button
                      type="button"
                      disabled={mutation.isPending}
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setPending({
                          ...profession,
                          requires_credentials: !profession.requires_credentials,
                        });
                      }}
                      className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
                    >
                      {profession.requires_credentials
                        ? t("setup.trackA")
                        : t("setup.trackB")}
                    </button>
                    <p className="text-[11px] text-[#52736a]">
                      {t("setup.help.professionsTrack")}
                    </p>
                  </div>
                </td>
                <td>
                  <div className="space-y-1 py-1">
                    <button
                      type="button"
                      disabled={mutation.isPending}
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setPending({
                          ...profession,
                          active: !profession.active,
                        });
                      }}
                      className="rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58] disabled:opacity-50"
                    >
                      <StatusPill
                        status={profession.active ? "active" : "inactive"}
                        label={
                          profession.active
                            ? t("common.active")
                            : t("common.inactive")
                        }
                      />
                    </button>
                    <p className="text-[11px] text-[#52736a]">
                      {t("setup.help.professionsActive")}
                    </p>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmationDialog
        open={Boolean(pending)}
        title={t("confirm.saveProfession.title")}
        description={t("confirm.saveProfession.description")}
        confirmLabel={t("confirm.saveProfession.confirmLabel")}
        cancelLabel={t("common.cancel")}
        error={error}
        pending={mutation.isPending}
        onCancel={() => setPending(null)}
        onConfirm={() => pending && mutation.mutate(pending)}
      />
    </section>
  );
}
