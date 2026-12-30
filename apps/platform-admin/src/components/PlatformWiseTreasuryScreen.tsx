"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getWiseStatus, mapWiseError } from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformWiseAccountsPanel from "./PlatformWiseAccountsPanel";
import PlatformWiseErrorNotice from "./PlatformWiseErrorNotice";
import PlatformWiseSettingsCard from "./PlatformWiseSettingsCard";
import PlatformWiseSweepsPanel from "./PlatformWiseSweepsPanel";

const wiseStatusKey = ["platform-commerce", "wise", "status"] as const;

/** Renders the Super Admin Wise Treasury status, balances, and sweep history. */
export default function PlatformWiseTreasuryScreen() {
  const { t } = useTranslation("platform");
  const statusQuery = useQuery({
    queryKey: wiseStatusKey,
    queryFn: () => getWiseStatus(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const notConfiguredError = statusQuery.error && mapWiseError(statusQuery.error).code === "WISE_NOT_CONFIGURED";
  const status = statusQuery.data ?? null;

  return (
    <div className="space-y-5" aria-labelledby="wise-treasury-title">
      <h2 id="wise-treasury-title" className="sr-only">{t("commerceWise.pageTitle")}</h2>
      {statusQuery.isError && !notConfiguredError ? (
        <PlatformWiseErrorNotice error={statusQuery.error} />
      ) : null}
      {notConfiguredError ? (
        <section className="rounded-2xl border border-[#d7e5df] bg-[#f7fbf8] p-4 text-sm text-[#31594d]" role="status">
          {t("commerceWise.status.setupPending")}
        </section>
      ) : null}
      {statusQuery.isPending ? (
        <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 text-sm text-[#52736a]" role="status" aria-live="polite">
          {t("commerceWise.status.loading")}
        </section>
      ) : null}
      {status ? (
        <PlatformWiseSettingsCard
          key={JSON.stringify([
            status.configured_account_country,
            status.configured_target_sweep_currency,
            status.wise_funding_mode,
            status.unsupported_countries,
          ])}
          status={status}
        />
      ) : null}
      <PlatformWiseAccountsPanel
        configured={status?.configured === true}
        sweepsSupported={status?.sweeps_supported === true}
      />
      <PlatformWiseSweepsPanel
        configured={status?.configured === true}
        sweepsSupported={status?.sweeps_supported === true}
      />
    </div>
  );
}
