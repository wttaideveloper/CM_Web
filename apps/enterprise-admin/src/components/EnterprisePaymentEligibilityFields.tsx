"use client";

import type { PaymentEligibilityResponse } from "@ihp/commerce";
import { useTranslation } from "react-i18next";

import { formatEnterprisePaymentEligibilityDate } from "@/lib/enterprise-payments";

const REASON_TRANSLATION_KEYS: Readonly<Record<string, string>> = {
  payment_not_verified: "eligibilityReasonPaymentNotVerified",
  fulfillment_unverified: "eligibilityReasonFulfillmentUnverified",
  holding_period: "eligibilityReasonHoldingPeriod",
  funds_not_cleared: "eligibilityReasonFundsNotCleared",
  disputed: "eligibilityReasonDisputed",
};

/** Displays only the eligibility status, date, and reasons returned by the Payments API. */
export default function EnterprisePaymentEligibilityFields({ value }: { value: PaymentEligibilityResponse }) {
  const { t } = useTranslation("enterpriseFinance");
  const onHold = value.reasons.includes("holding_period");
  const reasons = value.reasons.length
    ? value.reasons.map((reason) => {
      const translationKey = REASON_TRANSLATION_KEYS[reason];
      return translationKey
        ? t(translationKey)
        : reason.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    }).join(", ")
    : t("eligibilityNoReasons");
  const fields: readonly [string, string][] = [
    [t("eligibilityStatus"), t(value.eligible ? "eligibilityEligible" : "eligibilityNotEligible")],
    [t("eligibilityClearingHold"), t(onHold ? "eligibilityHoldActive" : "eligibilityHoldInactive")],
    [t("eligibilityDate"), value.eligible_at ? formatEnterprisePaymentEligibilityDate(value.eligible_at) : t("noValue")],
    [t("eligibilityReasons"), reasons],
  ];

  return (
    <dl className="mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-2">
      {fields.map(([label, fieldValue]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-semibold text-[#52736a]">{label}</dt>
          <dd className="mt-1 break-words text-sm font-medium text-[#06201c]">{fieldValue}</dd>
        </div>
      ))}
    </dl>
  );
}
