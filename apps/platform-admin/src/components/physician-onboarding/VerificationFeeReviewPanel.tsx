"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, DateCell, ShortId, StatusPill } from "@ihp/ui";
import {
  feeStateToPillStatus,
  physicianQueryKeys,
  platformAdminPhysicianService,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import type { ApplicantVerificationFee } from "@ihp/physician-onboarding/types";

interface Props {
  applicationId: string;
  fee: ApplicantVerificationFee | null;
  onWaiverSuccess: () => void;
}

/** Displays an application's fee and supports a confirmed admin waiver. */
export function VerificationFeeReviewPanel({
  applicationId,
  fee,
  onWaiverSuccess,
}: Props) {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();
  const [waiveReason, setWaiveReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const waiveMutation = useMutation({
    mutationFn: () =>
      platformAdminPhysicianService.waiveVerificationFee(
        applicationId,
        waiveReason,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: physicianQueryKeys.applicationVerification(applicationId),
      });
      setWaiveReason("");
      setDialogError(null);
      setConfirmOpen(false);
      onWaiverSuccess();
    },
    onError: (error) => {
      const message =
        error instanceof PhysicianServiceError
          ? t(`errors.${error.code}`, {
              defaultValue: error.message || t("errors.generic"),
            })
          : t("errors.generic");
      setDialogError(message);
    },
  });

  if (!fee?.enabled) return null;

  return (
    <div className="space-y-3 rounded-xl border border-[#e1ebe6] p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-[#06201c]">
          {t("verification.feeTitle")} ·{" "}
          {fee.currency ?? t("setup.feeBaseCurrency")}{" "}
          {Number(fee.amount).toFixed(2)}
        </span>
        <StatusPill
          status={feeStateToPillStatus(fee.state)}
          label={t(`fee.states.${fee.state}`)}
        />
      </div>
      {fee.paid_at && (
        <p className="text-xs text-[#52736a]">
          {t("fee.paidAt")}: <DateCell value={fee.paid_at} />
        </p>
      )}
      {fee.payment_id && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#52736a]">
            <span>
              {t("review.paymentRecord")}: <ShortId value={fee.payment_id} />
            </span>
            <Link
              href={`/commerce/transactions?id=${encodeURIComponent(fee.payment_id)}`}
              className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
            >
              {t("review.viewCommerceTransaction")}
            </Link>
          </div>
          <p className="text-xs text-[#52736a]">
            {t("review.help.viewCommerceTransaction")}
          </p>
        </div>
      )}
      {fee.waived_reason && (
        <p className="text-xs text-[#52736a]">
          {t("fee.waivedReason")}: {fee.waived_reason}
        </p>
      )}
      {validationError && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700"
        >
          {validationError}
        </p>
      )}

      {fee.state === "unpaid" && (
        <div className="space-y-2 border-t border-[#e1ebe6] pt-3">
          <label
            htmlFor="waive-fee-reason"
            className="block text-xs font-medium text-[#52736a]"
          >
            {t("fee.waiveReasonLabel")}
          </label>
          <textarea
            id="waive-fee-reason"
            rows={2}
            placeholder={t("fee.waiveReasonPlaceholder")}
            value={waiveReason}
            onChange={(event) => {
              setWaiveReason(event.target.value);
              setValidationError(null);
            }}
            className="w-full rounded-xl border border-[#e1ebe6] px-3 py-2 text-sm text-[#06201c]"
          />
          <div className="space-y-1">
            <button
              type="button"
              disabled={waiveMutation.isPending}
              onClick={() => {
                if (waiveReason.trim().length < 3) {
                  setValidationError(t("errors.reasonRequired"));
                  return;
                }
                setValidationError(null);
                setDialogError(null);
                setConfirmOpen(true);
              }}
              className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
            >
              {t("fee.waiveAction")}
            </button>
            <p className="text-xs text-[#52736a]">{t("review.help.waiveFee")}</p>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={confirmOpen}
        title={t("confirm.waiveFee.title")}
        description={`${t("confirm.waiveFee.description")} "${waiveReason.trim()}"`}
        confirmLabel={t("confirm.waiveFee.confirmLabel")}
        cancelLabel={t("common.cancel")}
        error={dialogError}
        pending={waiveMutation.isPending}
        onCancel={() => {
          setDialogError(null);
          setConfirmOpen(false);
        }}
        onConfirm={() => waiveMutation.mutate()}
      />
    </div>
  );
}
