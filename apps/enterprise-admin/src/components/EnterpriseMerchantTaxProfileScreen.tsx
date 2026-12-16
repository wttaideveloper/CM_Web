"use client";

import { useTranslation } from "react-i18next";

import EnterpriseMerchantTaxProfileCard from "./EnterpriseMerchantTaxProfileCard";

/** Hosts the editable authenticated merchant tax profile for the current enterprise. */
export default function EnterpriseMerchantTaxProfileScreen({ accountId, tenantId, enterpriseId }: { accountId: string; tenantId: string; enterpriseId: string }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  return <main className="min-w-0 space-y-5 bg-white p-4 sm:p-6 lg:p-8" aria-labelledby="enterprise-merchant-tax-profile-title">
    <header>
      <h1 id="enterprise-merchant-tax-profile-title" className="text-2xl font-extrabold text-[#06201c]">{t("merchantTaxProfileTitle")}</h1>
      <p className="mt-2 max-w-3xl text-sm text-[#52736a]">{t("merchantTaxProfileDescription")}</p>
    </header>
    <EnterpriseMerchantTaxProfileCard accountId={accountId} tenantId={tenantId} enterpriseId={enterpriseId} />
  </main>;
}
