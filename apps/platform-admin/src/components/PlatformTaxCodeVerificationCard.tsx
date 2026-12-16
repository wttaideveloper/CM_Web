"use client";

import { useMutation } from "@tanstack/react-query";
import { verifyTaxProviderCodes } from "@ihp/commerce";
import { DateCell, StatusPill } from "@ihp/ui";
import { useTranslation } from "react-i18next";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { friendlyTaxClassLabel } from "./stripe-tax-code-catalog";

const resultLabelKey = {
  found: "found",
  unknown_code: "unknownCode",
  no_code: "noCode",
  could_not_check: "couldNotCheck",
} as const;

export default function PlatformTaxCodeVerificationCard() {
  const { t } = useTranslation("platformTaxRules");
  const mutation = useMutation({
    mutationFn: () => verifyTaxProviderCodes(platformCommerceRequest),
  });

  return (
    <section className="mt-4 rounded-xl border border-[#d7e5df] bg-white p-4" aria-labelledby="tax-code-verification-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 id="tax-code-verification-title" className="text-sm font-bold text-[#06201c]">{t("taxCodeVerification.title")}</h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-[#52736a]">{t("taxCodeVerification.description")}</p>
        </div>
        <button
          type="button"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate()}
          className="rounded-full border border-[#1f6a58] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-60"
        >
          {mutation.isPending ? t("taxCodeVerification.checking") : t("taxCodeVerification.check")}
        </button>
      </div>
      {mutation.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{t("taxCodeVerification.failed")}</p> : null}
      {mutation.data ? (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-[#52736a]" role="status">{t("taxCodeVerification.checkedAt")} <DateCell value={mutation.data.checked_at} /></p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e1ebe6] text-[#52736a]">
                  <th className="px-2 py-2 font-semibold">{t("taxCodeVerification.taxClass")}</th>
                  <th className="px-2 py-2 font-semibold">{t("taxCodeVerification.status")}</th>
                  <th className="px-2 py-2 font-semibold">{t("taxCodeVerification.stripeCategory")}</th>
                </tr>
              </thead>
              <tbody>
                {mutation.data.items.map((item) => (
                  <tr key={item.tax_class} className="border-b border-[#edf3f0] align-top">
                    <td className="px-2 py-2 font-medium text-[#31594d]">{friendlyTaxClassLabel(item.tax_class)}</td>
                    <td className="px-2 py-2">
                      <StatusPill
                        status={item.result === "found" ? "active" : item.result === "unknown_code" ? "failed" : "pending"}
                        label={t(`taxCodeVerification.${resultLabelKey[item.result]}`)}
                      />
                      {item.result === "could_not_check" ? <p className="mt-1 max-w-xs text-[#52736a]">{t("taxCodeVerification.retryLater")}</p> : null}
                    </td>
                    <td className="px-2 py-2 text-[#52736a]">
                      {item.stripe_name ?? "—"}
                      {item.stripe_description ? <p className="mt-1 max-w-sm leading-4 text-[#52736a]">{item.stripe_description}</p> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rounded-lg bg-[#fffaf0] px-3 py-2 text-xs leading-5 text-[#704900]">{t("taxCodeVerification.reviewNote")}</p>
        </div>
      ) : null}
    </section>
  );
}
