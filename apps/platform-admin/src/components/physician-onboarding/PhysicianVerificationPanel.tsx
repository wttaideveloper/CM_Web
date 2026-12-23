"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DateCell, ShortId, StatusPill } from "@ihp/ui";
import {
  checkStatusToPillStatus,
  physicianQueryKeys,
  platformAdminPhysicianService,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import type {
  ConsentPurpose,
  VerificationCheckRecord,
} from "@ihp/physician-onboarding/types";
import { CredentialCheckForm } from "./CredentialCheckForm";
import { VerificationCheckSummary } from "./VerificationCheckSummary";
import { VerificationFeeReviewPanel } from "./VerificationFeeReviewPanel";

/** Shows consent-gated, advisory checks and fee state for an application. */
export function PhysicianVerificationPanel({
  applicationId,
}: {
  applicationId: string;
}) {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const verificationQuery = useQuery({
    queryKey: physicianQueryKeys.applicationVerification(applicationId),
    queryFn: () =>
      platformAdminPhysicianService.getApplicationVerification(applicationId),
  });

  const mapError = (error: unknown) => {
    if (!(error instanceof PhysicianServiceError)) return t("errors.generic");
    return t(`errors.${error.code}`, {
      defaultValue: error.message || t("errors.generic"),
    });
  };

  const aiMutation = useMutation({
    mutationFn: () =>
      platformAdminPhysicianService.runAiCheck(applicationId),
    onSuccess: (record) => {
      void queryClient.invalidateQueries({
        queryKey: physicianQueryKeys.applicationVerification(applicationId),
      });
      void queryClient.invalidateQueries({
        queryKey: ["physician-document-access-log"],
      });
      setErrorMsg(null);
      setNoticeMsg(
        record.status === "unavailable"
          ? t("verification.unavailableNote")
          : null,
      );
    },
    onError: (error) => setErrorMsg(mapError(error)),
  });
  const onlineMutation = useMutation({
    mutationFn: () =>
      platformAdminPhysicianService.runOnlineCheck(applicationId),
    onSuccess: (record) => {
      void queryClient.invalidateQueries({
        queryKey: physicianQueryKeys.applicationVerification(applicationId),
      });
      setErrorMsg(null);
      setNoticeMsg(
        record.status === "unavailable"
          ? t("verification.unavailableNote")
          : null,
      );
    },
    onError: (error) => setErrorMsg(mapError(error)),
  });
  if (verificationQuery.isLoading) {
    return <div className="h-48 animate-pulse rounded-2xl bg-[#f0f5f2]" />;
  }
  if (verificationQuery.isError || !verificationQuery.data) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        <span>{t("errors.generic")}</span>
        <button
          type="button"
          onClick={() => void verificationQuery.refetch()}
          className="rounded-lg border border-red-300 px-3 py-1 font-medium"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }

  const data = verificationQuery.data;
  const hasConsent = (purpose: ConsentPurpose) =>
    data.consents.some(
      (consent) => consent.purpose === purpose && consent.granted,
    );

  return (
    <section className="space-y-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="text-base font-semibold text-[#06201c]">
          {t("verification.title")}
        </h2>
        <p className="mt-1 rounded-xl border border-[#e1ebe6] bg-[#f8fbf9] px-3 py-2 text-xs text-[#52736a]">
          {t("verification.advisoryBanner")}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {noticeMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-[#06201c]">
          {t("verification.consentsTitle")}:
        </span>
        {(
          [
            "ai_document_review",
            "credential_verification",
            "online_verification",
          ] as const
        ).map((purpose) => {
          const granted = hasConsent(purpose);
          return (
            <StatusPill
              key={purpose}
              status={granted ? "active" : "inactive"}
              label={`${t(`consents.purposes.${purpose}`)}: ${
                granted ? t("consents.granted") : t("consents.notGranted")
              }`}
            />
          );
        })}
      </div>

      <VerificationFeeReviewPanel
        applicationId={applicationId}
        fee={data.fee}
        onWaiverSuccess={() => setNoticeMsg(t("fee.waiveSuccess"))}
      />

      <VerificationCheckSummary
        title={t("verification.aiCheckTitle")}
        record={data.document_ai}
        enabled={data.ai_enabled}
        consented={hasConsent("ai_document_review")}
        running={aiMutation.isPending}
        runLabel={t("verification.runAiCheck")}
        onRun={() => aiMutation.mutate()}
      />
      <VerificationCheckSummary
        title={t("verification.onlineCheckTitle")}
        record={data.online}
        enabled={true}
        consented={hasConsent("online_verification")}
        running={onlineMutation.isPending}
        runLabel={t("verification.runOnlineCheck")}
        onRun={() => onlineMutation.mutate()}
      />

      <CredentialCheckForm
        applicationId={applicationId}
        provider={data.credential_provider}
        hasConsent={hasConsent("credential_verification")}
        latest={data.credential}
      />

      <div className="border-t border-[#e1ebe6] pt-3">
        <button
          type="button"
          onClick={() => setShowHistory((previous) => !previous)}
          className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
        >
          {showHistory
            ? t("verification.hideHistory")
            : `${t("verification.showHistory")} — ${t(
                "verification.historyTitle",
                { count: data.history.length },
              )}`}
        </button>
        {showHistory && <VerificationHistory history={data.history} />}
      </div>

    </section>
  );
}

function VerificationHistory({
  history,
}: {
  history: VerificationCheckRecord[];
}) {
  const { t } = useTranslation("physicianOnboarding");

  if (history.length === 0) {
    return (
      <p className="mt-2 text-xs text-[#52736a]">
        {t("verification.historyEmpty")}
      </p>
    );
  }

  return (
    <div className="mt-2 space-y-2 text-xs text-[#52736a]">
      {history.map((item) => (
        <div
          key={item.id}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[#e1ebe6] px-3 py-2"
        >
          <ShortId value={item.id} />
          <span className="font-medium uppercase text-[#06201c]">
            {item.kind}
          </span>
          <StatusPill
            status={checkStatusToPillStatus(item.status)}
            label={t(`verification.statuses.${item.status}`, {
              defaultValue: item.status,
            })}
          />
          {item.provider && <span>{item.provider}</span>}
          {item.reference_id && (
            <span>
              {t("verification.referenceId")}: {item.reference_id}
            </span>
          )}
          <DateCell value={item.created_at} />
        </div>
      ))}
    </div>
  );
}
