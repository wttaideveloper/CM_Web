"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, ShortId, StatusPill } from "@ihp/ui";
import {
  physicianQueryKeys,
  platformAdminPhysicianService,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import { getSafeLinkedInProfileUrl } from "@ihp/physician-onboarding/form";
import type {
  DecisionAction,
  FieldError,
  PhysicianApplication,
} from "@ihp/physician-onboarding/types";
import { PhysicianApplicationSummary } from "./PhysicianApplicationSummary";
import { PhysicianDocumentsPanel } from "./PhysicianDocumentsPanel";
import { PhysicianVerificationPanel } from "./PhysicianVerificationPanel";
import { ProviderPortalAccessPanel } from "./ProviderPortalAccessPanel";
import { ProviderApplicationAuditPanel } from "./ProviderApplicationAuditPanel";

/** Loads one applicant and coordinates the review, verification, and decision panels. */
export function PhysicianReviewDetail({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation("physicianOnboarding");
  const detailQuery = useQuery({
    queryKey: physicianQueryKeys.applicationDetail(applicationId),
    queryFn: () =>
      platformAdminPhysicianService.getApplicationById(applicationId),
  });
  const historicalQuery = useQuery({
    queryKey: ["physician-application-form-configuration", applicationId],
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      platformAdminPhysicianService.getApplicationFormConfiguration(
        applicationId,
        { signal },
      ),
    enabled: Boolean(detailQuery.data?.form_configuration_version_id),
    retry: false,
  });
  if (detailQuery.isLoading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-[#f0f5f2]" />;
  }
  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div role="alert" className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <span>{t("errors.generic")}</span>
        <button type="button" onClick={() => void detailQuery.refetch()} className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]">{t("common.retry")}</button>
      </div>
    );
  }
  const app = detailQuery.data;
  const safeLinkedInUrl = getSafeLinkedInProfileUrl(app.linkedin_url);
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#52736a]">
          {t("common.platformEyebrow")}
        </p>
        <Link href="/physician-applications" className="inline-block text-sm font-semibold text-[#1f6a58] hover:text-[#175546]">← {t("review.backToQueue")}</Link>
      </div>
      <section className="space-y-2 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h1 className="text-2xl font-semibold">{app.full_name ?? "—"}</h1><div className="mt-1 flex flex-wrap gap-2 text-xs text-[#52736a]"><ShortId value={app.id} /><span>{app.country ?? "—"}</span></div></div>
          <StatusPill status={app.status} label={t(`status.${app.status}`)} />
        </div>
        <p className="text-sm text-[#52736a]">{app.email ?? "—"} {app.phone ? `· ${app.phone}` : ""}</p>
        {app.bio && <p className="text-sm">{app.bio}</p>}
        {safeLinkedInUrl ? (
          <a href={safeLinkedInUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-medium underline">{t("review.linkedinProfile")}</a>
        ) : app.linkedin_url ? (
          <p role="status" className="text-sm text-amber-800">{t("review.invalidLinkedinProfile")}</p>
        ) : null}
        {app.enterprise_id ? (
          <div className="space-y-1 pt-2">
            <Link
              href={`/enterprises/${encodeURIComponent(app.enterprise_id)}`}
              className="inline-flex rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
            >
              {t("review.viewEnterprise")}
            </Link>
            <p className="text-xs text-[#52736a]">
              {t("review.help.viewEnterprise")}
            </p>
          </div>
        ) : null}
      </section>
      <PhysicianApplicationSummary
        application={app}
        formConfiguration={historicalQuery.data ?? null}
      />
      <PhysicianDocumentsPanel documents={app.documents} />
      <PhysicianVerificationPanel applicationId={app.id} />
      <ProviderPortalAccessPanel application={app} />
      <DecisionPanel
        key={`${app.id}-${Boolean(app.identity_verified)}-${Boolean(app.credentials_verified)}`}
        app={app}
      />
      <ProviderApplicationAuditPanel applicationId={app.id} />
    </div>
  );
}
function DecisionPanel({ app }: { app: PhysicianApplication }) {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();
  const verificationQuery = useQuery({
    queryKey: physicianQueryKeys.applicationVerification(app.id),
    queryFn: () =>
      platformAdminPhysicianService.getApplicationVerification(app.id),
  });
  const [identityVerified, setIdentityVerified] = useState(Boolean(app.identity_verified));
  const [credentialsVerified, setCredentialsVerified] = useState(Boolean(app.credentials_verified));
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [notificationReason, setNotificationReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [pendingAction, setPendingAction] = useState<DecisionAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const reviewable = app.status === "submitted";
  const availableActions: DecisionAction[] =
    app.status === "submitted"
      ? ["request_changes", "reject"]
      : app.status === "approved"
        ? ["suspend"]
        : app.status === "suspended"
          ? ["reinstate"]
          : [];
  const reasonRequired = availableActions.some((action) =>
    ["request_changes", "reject", "suspend"].includes(action),
  );

  const mapError = (caught: unknown) => {
    if (!(caught instanceof PhysicianServiceError)) return t("errors.generic");
    if (
      [
        "VERIFICATION_REQUIRED",
        "VERIFICATION_FEE_REQUIRED",
        "APPLICATION_NO_LONGER_VALID",
      ].includes(caught.code) &&
      caught.message.trim()
    ) {
      return caught.message;
    }
    return t(`errors.${caught.code}`, { defaultValue: caught.message || t("errors.generic") });
  };
  const handleMutationError = (caught: unknown) => {
    setError(mapError(caught));
    setFieldErrors(
      caught instanceof PhysicianServiceError ? caught.errors ?? [] : [],
    );
  };
  const verifyMutation = useMutation({
    mutationFn: () => platformAdminPhysicianService.verifyApplication(app.id, {
      identity_verified: identityVerified,
      credentials_verified: credentialsVerified,
      note: note.trim() || undefined,
    }),
    onSuccess: (updated) => {
      queryClient.setQueryData(physicianQueryKeys.applicationDetail(app.id), updated);
      setError(null);
      setFieldErrors([]);
      setNotice(t("review.checkpointsSaved"));
    },
    onError: handleMutationError,
  });
  const decisionMutation = useMutation({
    mutationFn: (action: DecisionAction) => {
      if (action === "approve") return platformAdminPhysicianService.approveApplication(app.id, note);
      if (action === "request_changes") {
        return platformAdminPhysicianService.requestChanges(
          app.id,
          reason,
          notificationReason,
        );
      }
      if (action === "reject") {
        return platformAdminPhysicianService.rejectApplication(
          app.id,
          reason,
          notificationReason,
        );
      }
      if (action === "suspend") {
        return platformAdminPhysicianService.suspendProvider(
          app.id,
          reason,
          notificationReason,
        );
      }
      return platformAdminPhysicianService.reinstateProvider(
        app.id,
        reason.trim() || undefined,
      );
    },
    onSuccess: (updated, action) => {
      const detailQueryKey = physicianQueryKeys.applicationDetail(app.id);
      queryClient.setQueryData(detailQueryKey, updated);
      void queryClient.invalidateQueries({ queryKey: detailQueryKey });
      void queryClient.invalidateQueries({ queryKey: ["physician-applications"] });
      setPendingAction(null);
      setError(null);
      setFieldErrors([]);
      setReason("");
      setNotificationReason("");
      setNotice(t(`review.actionSuccess.${action}`));
    },
    onError: handleMutationError,
  });

  const feeRequiresApproval =
    verificationQuery.data?.fee?.enabled === true &&
    verificationQuery.data.fee.required === true &&
    verificationQuery.data.fee.collect_before === "approval";
  const feeCleared =
    verificationQuery.data?.fee?.state === "paid" ||
    verificationQuery.data?.fee?.state === "waived";
  const decisionPending =
    verifyMutation.isPending || decisionMutation.isPending;
  const approvalCheckpointsSaved =
    app.identity_verified === true && app.credentials_verified === true;
  const approvalBlocked =
    verificationQuery.isLoading ||
    verificationQuery.isError ||
    !approvalCheckpointsSaved ||
    (feeRequiresApproval && !feeCleared);

  const requestAction = (action: DecisionAction) => {
    if (decisionPending || (action === "approve" && approvalBlocked)) return;
    setFieldErrors([]);
    if (["request_changes", "reject", "suspend"].includes(action) && reason.trim().length < 3) {
      setError(t("errors.reasonRequired"));
      return;
    }
    if (
      ["request_changes", "reject", "suspend"].includes(action) &&
      notificationReason.trim().length > 0 &&
      notificationReason.trim().length < 3
    ) {
      setError(t("errors.notificationReasonTooShort"));
      return;
    }
    setError(null);
    setFieldErrors([]);
    setNotice(null);
    setPendingAction(action);
  };

  return (
    <div className="space-y-4">
      {error && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {fieldErrors.length > 0 ? (
        <ul
          role="alert"
          className="list-disc space-y-1 rounded-2xl border border-red-200 bg-red-50 p-4 pl-9 text-sm text-red-700"
        >
          {fieldErrors.map((fieldError, index) => (
            <li key={`${fieldError.field}-${index}`}>
              <span className="font-semibold">{fieldError.field}:</span>{" "}
              {fieldError.message}
            </li>
          ))}
        </ul>
      ) : null}
      {notice && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}
      {verificationQuery.isError ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{t("review.approvalFeeStatusUnavailable")}</span>
          <button type="button" onClick={() => void verificationQuery.refetch()} className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]">
            {t("common.retry")}
          </button>
        </div>
      ) : null}
      {feeRequiresApproval && !feeCleared ? (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {t("review.approvalFeeRequired")}
        </p>
      ) : null}
      <section className="space-y-3 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
        <div>
          <h2 className="font-semibold">{t("review.checkpointsTitle")}</h2>
          <p className="text-xs text-[#52736a]">{t("review.help.checkpointsRequired")}</p>
        </div>
        <div className="space-y-1">
          <label className="flex items-center gap-2.5 text-sm font-medium text-[#06201c]">
            <input
              type="checkbox"
              checked={identityVerified}
              disabled={!reviewable || verifyMutation.isPending}
              onChange={(event) => setIdentityVerified(event.target.checked)}
              className="h-6 w-6 rounded border-[#9fb5ad] accent-[#1f6a58]"
            />
            {t("review.identityVerified")}
          </label>
          <p className="pl-6 text-xs text-[#52736a]">
            {t("review.help.identityVerified")}
          </p>
        </div>
        <div className="space-y-1">
          <label className="flex items-center gap-2.5 text-sm font-medium text-[#06201c]">
            <input
              type="checkbox"
              checked={credentialsVerified}
              disabled={!reviewable || verifyMutation.isPending}
              onChange={(event) => setCredentialsVerified(event.target.checked)}
              className="h-6 w-6 rounded border-[#9fb5ad] accent-[#1f6a58]"
            />
            {t("review.credentialsVerified")}
          </label>
          <p className="pl-6 text-xs text-[#52736a]">
            {t("review.help.credentialsVerified")}
          </p>
        </div>
        <label className="block text-xs text-[#52736a]" htmlFor="decision-note">
          {t("review.optionalNote")}
          <input
            id="decision-note"
            placeholder={t("review.placeholders.note")}
            value={note}
            disabled={!reviewable || verifyMutation.isPending}
            onChange={(event) => setNote(event.target.value)}
            className="mt-1 w-full rounded-xl border border-[#e1ebe6] px-3 py-2"
          />
          <span className="mt-1 block text-xs text-[#52736a]">
            {t("review.help.note")}
          </span>
        </label>
        {reviewable ? (
          <div className="space-y-1">
            <button
              type="button"
              disabled={decisionPending}
              onClick={() => {
                if (!decisionPending) verifyMutation.mutate();
              }}
              className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
            >
              {t("review.saveCheckpoints")}
            </button>
            <p className="text-xs text-[#52736a]">
              {t("review.help.saveCheckpoints")}
            </p>
          </div>
        ) : null}
      </section>
      <section className="space-y-3 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
        <div>
          <h2 className="font-semibold">{t("review.decisionTitle")}</h2>
          <p className="text-xs text-[#52736a]">{t("review.help.decisionTitle")}</p>
        </div>
        {availableActions.length > 0 ? (
          <label
            className="block text-xs text-[#52736a]"
            htmlFor="decision-reason"
          >
            {t("review.reason")}
            {reasonRequired ? (
              <span className="ml-1 font-semibold text-amber-800">
                {t("review.reasonRequiredForDecisions")}
              </span>
            ) : null}
            <textarea
              id="decision-reason"
              placeholder={t(
                availableActions.includes("reinstate")
                  ? "review.placeholders.reinstateReason"
                  : "review.placeholders.reason",
              )}
              value={reason}
              disabled={decisionMutation.isPending}
              aria-required={reasonRequired || undefined}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              maxLength={2000}
              className="mt-1 w-full rounded-xl border border-[#e1ebe6] px-3 py-2"
            />
            <span className="mt-1 block text-xs text-[#52736a]">
              {t(
                availableActions.includes("reinstate")
                  ? "review.help.reinstateReason"
                  : "review.help.reason",
              )}
            </span>
          </label>
        ) : null}
        {availableActions.some((action) =>
          ["request_changes", "reject", "suspend"].includes(action),
        ) ? (
          <label
            className="block text-xs text-[#52736a]"
            htmlFor="notification-reason"
          >
            {t("review.notificationReason")}
            <textarea
              id="notification-reason"
              placeholder={t("review.placeholders.notificationReason")}
              value={notificationReason}
              disabled={decisionMutation.isPending}
              onChange={(event) => setNotificationReason(event.target.value)}
              rows={2}
              maxLength={300}
              className="mt-1 w-full rounded-xl border border-[#e1ebe6] px-3 py-2"
            />
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("review.help.notificationReason")}
            </span>
          </label>
        ) : null}
        <div className="flex flex-wrap items-start gap-4">
          {reviewable ? (
            <div className="space-y-2">
              <div
                role="status"
                className={`max-w-md rounded-xl border p-3 text-xs ${
                  !approvalBlocked &&
                  app.identity_verified &&
                  app.credentials_verified &&
                  (!feeRequiresApproval || feeCleared)
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <p className="mb-1 font-semibold">
                  {t("review.approvalReadinessTitle")}
                </p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>
                    {t("review.approvalCheckpointStatus", {
                      checkpoint: t("review.identityVerified"),
                      state: app.identity_verified
                        ? t("review.saved")
                        : t("review.notSaved"),
                    })}
                  </li>
                  <li>
                    {t("review.approvalCheckpointStatus", {
                      checkpoint: t("review.credentialsVerified"),
                      state: app.credentials_verified
                        ? t("review.saved")
                        : t("review.notSaved"),
                    })}
                  </li>
                  <li>
                    {t("review.approvalFeeStatus", {
                      state: verificationQuery.isLoading
                        ? t("review.checking")
                        : verificationQuery.isError
                          ? t("review.unavailable")
                          : feeRequiresApproval
                            ? feeCleared
                              ? t("review.cleared")
                              : t("review.notCleared")
                            : t("review.notRequired"),
                    })}
                  </li>
                </ul>
              </div>
              <button
                type="button"
                disabled={
                  decisionPending ||
                  approvalBlocked
                }
                onClick={() => requestAction("approve")}
                className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
              >
                {t("review.approve")}
              </button>
              <p className="max-w-xs text-xs text-[#52736a]">
                {t("review.help.approveRequired")}
              </p>
            </div>
          ) : null}
          {availableActions.map((action) => {
            const buttonClass =
              action === "reinstate"
                ? "rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
                : action === "request_changes"
                  ? "rounded-xl border border-[#d97706] bg-white px-4 py-2 text-sm font-semibold text-[#9a5b00] transition hover:bg-[#fff8eb] disabled:opacity-50"
                  : "rounded-xl border border-[#b42318] bg-white px-4 py-2 text-sm font-semibold text-[#b42318] transition hover:bg-[#fff1f0] disabled:opacity-50";
            const labelKey =
              action === "request_changes" ? "requestChanges" : action;
            return (
              <div key={action} className="space-y-1">
                <button
                  type="button"
                  disabled={decisionPending}
                  onClick={() => requestAction(action)}
                  className={buttonClass}
                >
                  {t(`review.${labelKey}`)}
                </button>
                <p className="max-w-xs text-xs text-[#52736a]">
                  {t(`review.help.${labelKey}`)}
                </p>
              </div>
            );
          })}
        </div>
      </section>
      <ConfirmationDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction
            ? t(`confirm.${pendingAction}.title`, {
                defaultValue: t("common.confirm"),
              })
            : t("common.confirm")
        }
        description={
          pendingAction ? t(`confirm.${pendingAction}.description`) : ""
        }
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        error={error}
        pending={decisionMutation.isPending}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          if (
            pendingAction &&
            !decisionPending &&
            !(pendingAction === "approve" && approvalBlocked)
          ) {
            decisionMutation.mutate(pendingAction);
          }
        }}
      />
    </div>
  );
}
