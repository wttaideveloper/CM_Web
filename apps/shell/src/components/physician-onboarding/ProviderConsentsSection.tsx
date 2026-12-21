"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DateCell, StatusPill } from "@ihp/ui";
import {
  applicantPhysicianService,
  physicianQueryKeys,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import type { ConsentPurpose } from "@ihp/physician-onboarding/types";

/** Lets an applicant grant or withdraw consent for optional verification checks. */
export function ProviderConsentsSection({
  hasApplication,
}: {
  hasApplication: boolean;
}) {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const noticeQuery = useQuery({
    queryKey: physicianQueryKeys.consentNotice,
    queryFn: () => applicantPhysicianService.getConsentNotice(),
    enabled: hasApplication,
  });
  const consentsQuery = useQuery({
    queryKey: physicianQueryKeys.myConsents,
    queryFn: () => applicantPhysicianService.getMyConsents(),
    enabled: hasApplication,
  });

  const mapError = (error: unknown) => {
    if (!(error instanceof PhysicianServiceError)) return t("errors.generic");
    return t(`errors.${error.code}`, {
      defaultValue: error.message || t("errors.generic"),
    });
  };

  const grantMutation = useMutation({
    mutationFn: (purpose: ConsentPurpose) =>
      applicantPhysicianService.grantMyConsents([purpose]),
    onSuccess: (updated) => {
      queryClient.setQueryData(physicianQueryKeys.myConsents, updated);
      setErrorMsg(null);
    },
    onError: (error) => setErrorMsg(mapError(error)),
  });
  const revokeMutation = useMutation({
    mutationFn: (purpose: ConsentPurpose) =>
      applicantPhysicianService.revokeMyConsent(purpose),
    onSuccess: (updated) => {
      queryClient.setQueryData(physicianQueryKeys.myConsents, updated);
      setErrorMsg(null);
    },
    onError: (error) => setErrorMsg(mapError(error)),
  });

  if (!hasApplication) return null;
  if (noticeQuery.isLoading || consentsQuery.isLoading) {
    return <div className="h-36 animate-pulse rounded-2xl bg-[#f0f5f2]" />;
  }
  if (noticeQuery.isError || consentsQuery.isError || !noticeQuery.data) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        <span>{t("errors.generic")}</span>
        <button
          type="button"
          onClick={() => {
            void noticeQuery.refetch();
            void consentsQuery.refetch();
          }}
          className="rounded-lg border border-red-300 px-3 py-1 font-medium"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }

  const consentMap = new Map(
    (consentsQuery.data ?? []).map((consent) => [
      consent.purpose,
      consent,
    ]),
  );
  const busy = grantMutation.isPending || revokeMutation.isPending;

  return (
    <section className="space-y-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#06201c]">
            {t("consents.title")}
          </h2>
          <p className="text-xs text-[#52736a]">{t("consents.subtitle")}</p>
        </div>
        <span className="rounded-full border border-[#e1ebe6] bg-[#f8fbf9] px-2.5 py-0.5 text-xs text-[#52736a]">
          {t("consents.version", { version: noticeQuery.data.version })}
        </span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {errorMsg}
        </div>
      )}

      <div className="space-y-3">
        {noticeQuery.data.purposes.map((purpose) => {
          const current = consentMap.get(purpose.code);
          const isGranted = Boolean(current?.granted);
          const statusKey = isGranted
            ? "granted"
            : current?.revoked_at
              ? "revoked"
              : "notGranted";
          const pillStatus = isGranted
            ? "active"
            : current?.revoked_at
              ? "pending"
              : "inactive";

          return (
            <div
              key={purpose.code}
              className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#e1ebe6] p-4"
            >
              <div className="max-w-2xl space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#06201c]">
                    {purpose.label}
                  </span>
                  <StatusPill
                    status={pillStatus}
                    label={t(`consents.${statusKey}`)}
                  />
                </div>
                <p className="text-xs text-[#52736a]">{purpose.description}</p>
                {current?.granted_at && isGranted && (
                  <p className="text-xs text-[#52736a]">
                    {t("consents.grantedAt")}:{" "}
                    <DateCell value={current.granted_at} />
                  </p>
                )}
                {current?.revoked_at && !isGranted && (
                  <p className="text-xs text-[#52736a]">
                    {t("consents.revokedAt")}:{" "}
                    <DateCell value={current.revoked_at} />
                  </p>
                )}
              </div>

              <div className="flex flex-col items-end gap-1">
                {isGranted ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => revokeMutation.mutate(purpose.code)}
                    className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58]"
                  >
                    {t("consents.withdraw")}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => grantMutation.mutate(purpose.code)}
                    className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58]"
                  >
                    {t("consents.grant")}
                  </button>
                )}
                <span className="text-[11px] text-[#52736a]">
                  {t("consents.help.action")}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
