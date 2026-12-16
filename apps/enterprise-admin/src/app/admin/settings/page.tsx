"use client";

import { useAuth } from "@ihp/auth";
import { useTenant } from "@ihp/enterprise-runtime";
import { useTranslation } from "react-i18next";

import Link from "next/link";
import CurrentEnterpriseGuard from "@/components/CurrentEnterpriseGuard";
import EnterpriseMerchantTaxProfileCard from "@/components/EnterpriseMerchantTaxProfileCard";
import EnterprisePaymentCurrencyCard from "@/components/EnterprisePaymentCurrencyCard";
import { EnterpriseSettingsScreen } from "@ihp/enterprise-settings";

export default function EnterpriseSettingsPage() {
  const { user } = useAuth();
  const { tenantId, isLoadingTenant, tenantError } = useTenant();
  const { t } = useTranslation("enterpriseFinanceRecords");
  const accountId = user?.id ?? user?.userId ?? null;
  if (isLoadingTenant) return <section role="status" className="p-6 text-sm text-[#52736a]">{t("loading")}</section>;
  if (!tenantId || !accountId) return <section role="alert" className="p-6 text-sm text-[#8f3b2f]">{tenantError ?? t("tenantUnavailable")}</section>;
  return <CurrentEnterpriseGuard>{({ enterpriseId }) => (
    <>
      <EnterpriseSettingsScreen />
      <div className="mx-auto mt-6 w-full max-w-6xl space-y-5 px-4 pb-8 sm:px-6 lg:px-8">
        <EnterprisePaymentCurrencyCard accountId={accountId} tenantId={tenantId} enterpriseId={enterpriseId} />
        <EnterpriseMerchantTaxProfileCard accountId={accountId} tenantId={tenantId} enterpriseId={enterpriseId} />
        <div className="flex justify-stretch sm:justify-end">
          <Link href="/admin/finance/settlements" className="w-full rounded-full border border-[#1f6a58] px-4 py-2 text-center text-sm font-bold text-[#1f6a58] hover:bg-[#f4faf7] sm:w-auto">
            Manage Settlement &amp; Payout Settings
          </Link>
        </div>
      </div>
    </>
  )}</CurrentEnterpriseGuard>;
}