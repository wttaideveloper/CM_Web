"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DateCell, StatusPill } from "@ihp/ui";
import {
  checkStatusToPillStatus,
  physicianQueryKeys,
  platformAdminPhysicianService,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import type {
  CredentialCheckStatus,
  VerificationCheckRecord,
} from "@ihp/physician-onboarding/types";

interface Props {
  applicationId: string;
  provider: string;
  hasConsent: boolean;
  latest: VerificationCheckRecord | null;
}

const STATUSES: CredentialCheckStatus[] = [
  "pending",
  "verified",
  "not_verified",
  "inconclusive",
];

const inputClass =
  "w-full rounded-xl border border-[#e1ebe6] bg-white px-3 py-2 text-sm text-[#06201c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58]";

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Records a credential check returned by a registry or verification service. */
export function CredentialCheckForm({
  applicationId,
  provider,
  hasConsent,
  latest,
}: Props) {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<CredentialCheckStatus>("verified");
  const [referenceId, setReferenceId] = useState("");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      platformAdminPhysicianService.recordCredentialCheck(applicationId, {
        status,
        reference_id: referenceId,
        source,
        note,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: physicianQueryKeys.applicationVerification(applicationId),
      });
      setReferenceId("");
      setSource("");
      setNote("");
      setErrorMsg(null);
      setSavedMsg(t("verification.credentialSaved"));
    },
    onError: (error) => {
      const message =
        error instanceof PhysicianServiceError
          ? t(`errors.${error.code}`, {
              defaultValue: error.message || t("errors.generic"),
            })
          : t("errors.generic");
      setErrorMsg(message);
      setSavedMsg(null);
    },
  });

  const isDisabled = provider === "none" || !hasConsent;

  return (
    <div className="space-y-3 rounded-xl border border-[#e1ebe6] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#06201c]">
          {t("verification.credentialCheckTitle")}
        </h3>
        {latest && (
          <StatusPill
            status={checkStatusToPillStatus(latest.status)}
            label={t(`verification.statuses.${latest.status}`, {
              defaultValue: latest.status,
            })}
          />
        )}
        {!latest ? (
          <StatusPill
            status="inactive"
            label={
              provider === "none"
                ? t("verification.providerNotConfigured")
                : hasConsent
                  ? t("verification.notRun")
                  : t("verification.consentMissing")
            }
          />
        ) : null}
      </div>

      {latest ? (
        <div className="text-xs text-[#52736a]">
          {t("verification.provider")}:{" "}
          <strong className="text-[#06201c]">
            {latest.provider ?? provider}
          </strong>
          {latest.reference_id && (
            <>
              {" "}
              · {t("verification.referenceId")}:{" "}
              <code>{latest.reference_id}</code>
            </>
          )}
          {latest.completed_at && (
            <>
              {" "}
              · <DateCell value={latest.completed_at} />
            </>
          )}
          {isPlainRecord(latest.result) &&
          typeof latest.result.note === "string" &&
          latest.result.note.trim() ? (
            <p className="mt-1 text-[#52736a]">
              {t("verification.note")}:{" "}
              <span className="text-[#06201c]">{latest.result.note.trim()}</span>
            </p>
          ) : null}
        </div>
      ) : (
        provider !== "none" && hasConsent ? (
          <p className="text-xs text-[#52736a]">{t("verification.notRunYet")}</p>
        ) : null
      )}

      {provider === "none" && (
        <p className="text-xs text-amber-700">
          {t("verification.providerNotConfiguredHint")}
        </p>
      )}
      {provider !== "none" && !hasConsent && (
        <p className="text-xs text-amber-700">
          {t("verification.consentMissingHint")}
        </p>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700"
        >
          {errorMsg}
        </div>
      )}
      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-800">
          {savedMsg}
        </div>
      )}

      {!isDisabled && (
        <div className="grid gap-3 pt-1 md:grid-cols-2">
          <div>
            <label
              htmlFor="cred-status"
              className="mb-1 block text-xs font-medium text-[#52736a]"
            >
              {t("verification.statusLabel")}
            </label>
            <select
              id="cred-status"
              value={status}
              onChange={(event) => {
                const nextStatus = STATUSES.find(
                  (candidate) => candidate === event.target.value,
                );
                if (nextStatus) setStatus(nextStatus);
              }}
              className={inputClass}
            >
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {t(`verification.statuses.${item}`)}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-[#52736a]">
              {t("review.help.credStatus")}
            </p>
          </div>
          <div>
            <label
              htmlFor="cred-ref"
              className="mb-1 block text-xs font-medium text-[#52736a]"
            >
              {t("verification.referenceId")}
            </label>
            <input
              id="cred-ref"
              placeholder={t("review.placeholders.credRef")}
              value={referenceId}
              onChange={(event) => setReferenceId(event.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-[#52736a]">
              {t("review.help.credRef")}
            </p>
          </div>
          <div>
            <label
              htmlFor="cred-source"
              className="mb-1 block text-xs font-medium text-[#52736a]"
            >
              {t("verification.source")}
            </label>
            <input
              id="cred-source"
              placeholder={t("review.placeholders.credSource")}
              value={source}
              onChange={(event) => setSource(event.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-[#52736a]">
              {t("review.help.credSource")}
            </p>
          </div>
          <div>
            <label
              htmlFor="cred-note"
              className="mb-1 block text-xs font-medium text-[#52736a]"
            >
              {t("verification.note")}
            </label>
            <input
              id="cred-note"
              placeholder={t("review.placeholders.credNote")}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-[#52736a]">
              {t("review.help.credNote")}
            </p>
          </div>
          <div className="space-y-1 md:col-span-2">
            <button
              type="button"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate()}
              className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
            >
              {t("verification.recordCredential")}
            </button>
            <p className="text-xs text-[#52736a]">
              {t("review.help.recordCredential")}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
