"use client";

import { useTranslation } from "react-i18next";
import { mapWiseError } from "@ihp/commerce";

/** Renders a localized Wise error without exposing raw upstream response text. */
export default function PlatformWiseErrorNotice({
  error,
  onRefreshQuote,
}: {
  error: unknown;
  onRefreshQuote?: () => void;
}) {
  const { t } = useTranslation("platform");
  const presentation = mapWiseError(error);
  const message = t(`commerceWise.${presentation.messageKey}`, {
    reason: presentation.reason ?? t("commerceWise.details.notAvailable"),
    sweepId: presentation.sweepId ?? t("commerceWise.details.notAvailable"),
    sweepStatus: presentation.sweepStatus ?? t("commerceWise.details.notAvailable"),
    availableAmount: presentation.availableAmount ?? t("commerceWise.details.notAvailable"),
    currency: presentation.currency ?? "",
  });
  return (
    <div role="alert" className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#7f2f28]">
      <p className="font-semibold">{t(`commerceWise.${presentation.titleKey}`)}</p>
      <p className="mt-1">{message}</p>
      {presentation.refreshQuote && onRefreshQuote ? (
        <button type="button" onClick={onRefreshQuote} className="mt-3 rounded-full border border-[#dba8a2] px-3 py-1.5 font-semibold text-[#9c2f24]">
          {t("commerceWise.quote.refreshQuote")}
        </button>
      ) : null}
    </div>
  );
}
