"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DateCell, StatusPill } from "@ihp/ui";
import {
  applicantPhysicianService,
  feeStateToPillStatus,
  physicianQueryKeys,
} from "@ihp/physician-onboarding/service";
import type {
  PhysicianApplication,
  PhysicianApplicationDraftInput,
} from "@ihp/physician-onboarding/types";
import { ProviderVerificationCheckout } from "./ProviderVerificationCheckout";
import { useProviderVerificationPaymentReturn } from "./useProviderVerificationPaymentReturn";

interface Props {
  hasApplication: boolean;
  application: PhysicianApplication | null;
  draft: PhysicianApplicationDraftInput;
}

/** Shows the configured fee and starts the verified payment checkout. */
export function ProviderVerificationFeeCard({
  hasApplication,
  application,
  draft,
}: Props) {
  const { t } = useTranslation("physicianOnboarding");

  const feeQuery = useQuery({
    queryKey: physicianQueryKeys.myVerificationFee,
    queryFn: () => applicantPhysicianService.getMyVerificationFee(),
    enabled: hasApplication,
  });
  const paymentReturn = useProviderVerificationPaymentReturn(
    feeQuery.data?.payment_id,
    feeQuery.isError ||
      (feeQuery.isSuccess && !feeQuery.isFetching),
    feeQuery.isError,
  );

  if (!hasApplication) return null;
  if (feeQuery.isLoading) {
    return <div className="h-28 animate-pulse rounded-2xl bg-[#f0f5f2]" />;
  }
  if (feeQuery.isError) {
    return (
      <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <div role="alert" className="flex items-center justify-between gap-3">
          <span>{t("errors.generic")}</span>
          <button
            type="button"
            onClick={() => void feeQuery.refetch()}
            className="rounded-lg border border-red-300 px-3 py-1 font-medium"
          >
            {t("common.retry")}
          </button>
        </div>
        {paymentReturn.error ? (
          <p role="alert">{paymentReturn.error}</p>
        ) : null}
        {paymentReturn.cancelled && paymentReturn.notice ? (
          <p role="status" className="text-sm text-amber-900">
            {paymentReturn.notice}
          </p>
        ) : null}
      </div>
    );
  }

  const fee = feeQuery.data;
  if (!fee || !fee.enabled || fee.state === "not_required") {
    if (!paymentReturn.error && !paymentReturn.notice && !paymentReturn.busy) {
      return null;
    }
    return (
      <div className="space-y-2 rounded-2xl border border-[#e1ebe6] bg-white p-4">
        {paymentReturn.error ? (
          <p role="alert" className="text-sm text-red-700">
            {paymentReturn.error}
          </p>
        ) : null}
        {paymentReturn.notice ? (
          <p role="status" className="text-sm text-emerald-800">
            {paymentReturn.notice}
          </p>
        ) : null}
        {paymentReturn.busy ? (
          <p role="status" className="text-sm text-[#52736a]">
            {t("fee.processingPayment")}
          </p>
        ) : null}
      </div>
    );
  }

  const canPay =
    fee.state === "unpaid" && fee.can_pay && fee.checkout !== null;
  const formattedAmount = Number(fee.amount).toFixed(2);

  return (
    <section className="space-y-3 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      {paymentReturn.error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {paymentReturn.error}
        </p>
      ) : null}
      {paymentReturn.notice && paymentReturn.cancelled ? (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {paymentReturn.notice}
        </p>
      ) : null}
      {paymentReturn.notice && !paymentReturn.cancelled ? (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {paymentReturn.notice}
        </p>
      ) : null}
      {paymentReturn.busy ? (
        <p role="status" className="text-sm text-[#52736a]">
          {t("fee.processingPayment")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#06201c]">
            {t("fee.title")}
          </h2>
          {fee.description && (
            <p className="text-xs text-[#52736a]">{fee.description}</p>
          )}
        </div>
        <StatusPill
          status={feeStateToPillStatus(fee.state)}
          label={t(`fee.states.${fee.state}`)}
        />
      </div>

      <div className="flex flex-wrap items-baseline gap-3 text-sm text-[#06201c]">
        <span className="text-xl font-semibold">
          {fee.currency ?? t("setup.feeBaseCurrency")} {formattedAmount}
        </span>
        <span className="text-xs text-[#52736a]">
          {fee.prices_include_tax
            ? t("fee.taxIncluded")
            : t("fee.taxExcluded")}
        </span>
      </div>

      <p className="text-xs text-[#52736a]">
        {fee.collect_before === "submit"
          ? t("fee.collectSubmitNote")
          : t("fee.collectApprovalNote")}
      </p>
      {fee.state === "unpaid" && !canPay ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
        >
          <span>{t("fee.paymentUnavailable")}</span>
          <button
            type="button"
            onClick={() => void feeQuery.refetch()}
            className="rounded-lg border border-amber-300 px-3 py-1 font-medium"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : null}

      {fee.paid_at && (
        <p className="text-xs text-[#52736a]">
          {t("fee.paidAt")}: <DateCell value={fee.paid_at} />
        </p>
      )}
      {fee.waived_reason && (
        <p className="text-xs text-[#52736a]">
          {t("fee.waivedReason")}:{" "}
          <span className="text-[#06201c]">{fee.waived_reason}</span>
        </p>
      )}

      {canPay && fee.checkout && application ? (
        <ProviderVerificationCheckout
          checkout={fee.checkout}
          application={application}
          draft={draft}
        />
      ) : null}
    </section>
  );
}
