"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  getAllCurrencies,
  getBaseCurrency,
  getRateProvider,
  getSupportedCurrencies,
} from "@ihp/commerce";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { readBaseCurrency, readRateMaxAgeHours } from "./platform-currencies-live";
import PlatformCurrencyCatalogSection from "./PlatformCurrencyCatalogSection";
import PlatformCurrencyRatesSection from "./PlatformCurrencyRatesSection";
import PlatformEnterpriseCurrencyPermissionsCard from "./PlatformEnterpriseCurrencyPermissionsCard";
import { AddCurrencyCard, BaseCurrencyCard, OverrideRateCard, RateProviderCard } from "./PlatformCurrencyForms";

/** Renders the live platform currency and exchange-rate workspace. */
export default function PlatformCurrenciesLiveScreen() {
  const { t } = useTranslation("platform");
  const allCurrencies = useQuery({
    queryKey: ["platform-commerce", "currencies", "all"],
    queryFn: () => getAllCurrencies(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const supportedCurrencies = useQuery({
    queryKey: ["platform-commerce", "currencies", "supported"],
    queryFn: () => getSupportedCurrencies(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const baseCurrencyQuery = useQuery({
    queryKey: ["platform-commerce", "currencies", "base"],
    queryFn: () => getBaseCurrency(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const rateProviderQuery = useQuery({
    queryKey: ["platform-commerce", "currencies", "rate-provider"],
    queryFn: () => getRateProvider(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const currentBase = readBaseCurrency(baseCurrencyQuery.data, allCurrencies.data?.base_currency);
  const rateMaxAgeHours = readRateMaxAgeHours(rateProviderQuery.data);
  const supportedCurrencyOptions = (supportedCurrencies.data?.items ?? [])
    .filter((currency) => currency.is_active)
    .map((currency) => ({
      value: currency.code,
      label: `${currency.code} — ${currency.name}`,
      keywords: [currency.name],
    }));

  return (
    <div className="space-y-5" aria-labelledby="currencies-page-title">
      <h2 id="currencies-page-title" className="sr-only">Currencies and exchange rates</h2>
      {baseCurrencyQuery.isError ? <p role="alert" className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#b42318]">{t("currencyForms.baseCurrencyLoadFailed")}<button type="button" onClick={() => void baseCurrencyQuery.refetch()} className="ml-2 underline">{t("currencyForms.retry")}</button></p> : null}
      <BaseCurrencyCard currentBase={currentBase} currencyOptions={supportedCurrencyOptions} />
      <AddCurrencyCard />
      <PlatformCurrencyCatalogSection allCurrencies={allCurrencies} supportedCurrencies={supportedCurrencies} baseCurrency={currentBase} />
      <RateProviderCard />
      <OverrideRateCard baseCurrency={currentBase} currencyOptions={supportedCurrencyOptions} />
      <PlatformCurrencyRatesSection
        currencies={allCurrencies.data?.items ?? []}
        maxAgeHours={rateMaxAgeHours}
      />
      <PlatformEnterpriseCurrencyPermissionsCard
        currencyOptions={supportedCurrencyOptions}
        currencyCatalogLoading={supportedCurrencies.isPending}
        currencyCatalogError={supportedCurrencies.isError ? t("currencyForms.currencyCatalogLoadFailed") : null}
        onRetryCurrencyCatalog={() => void supportedCurrencies.refetch()}
      />
    </div>
  );
}
