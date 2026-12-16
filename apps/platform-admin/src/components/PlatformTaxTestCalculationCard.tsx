"use client";

import { useId, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getTaxClassCatalog,
  getTaxProviderConfig,
  getSupportedCurrencies,
  testTaxCalculation,
  type TaxProviderTestResponse,
} from "@ihp/commerce";
import { useTranslation } from "react-i18next";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";
import { getCountrySearchOptions, getStateSearchOptionsForCountry } from "./tax-jurisdiction-options";
import { getPostalCodeSearchOptions } from "./tax-postal-code-options";
import { getTaxTestErrorMessageKey, getTaxTestWarningMessageKey, isPositiveTaxTestAmount } from "./platform-tax-test";

const card = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";

/** Provides a non-transactional tax test form using the backend's provider-calculation contract. */
export default function PlatformTaxTestCalculationCard() {
  const { t } = useTranslation("platformTaxRules");
  const fieldId = useId();
  const [enterpriseId, setEnterpriseId] = useState("");
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [taxClass, setTaxClass] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("");
  const [isBusiness, setIsBusiness] = useState(false);
  const [taxId, setTaxId] = useState("");
  const [taxExempt, setTaxExempt] = useState(false);
  const [allowFallback, setAllowFallback] = useState(true);
  const [result, setResult] = useState<TaxProviderTestResponse | null>(null);
  const [amountError, setAmountError] = useState(false);
  const [postalCodeError, setPostalCodeError] = useState(false);
  const [taxClassError, setTaxClassError] = useState(false);

  const classesQuery = useQuery({
    queryKey: ["platform-commerce", "tax", "classes"],
    queryFn: () => getTaxClassCatalog(platformCommerceRequest),
    retry: false,
    staleTime: 60_000,
  });
  const providerQuery = useQuery({
    queryKey: ["platform-commerce", "tax", "provider-config"],
    queryFn: () => getTaxProviderConfig(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const currenciesQuery = useQuery({
    queryKey: ["platform-commerce", "currencies", "supported"],
    queryFn: () => getSupportedCurrencies(platformCommerceRequest),
    retry: false,
    staleTime: 60_000,
  });
  const tenantsQuery = usePlatformEnterpriseTenants();

  const countryOptions = useMemo(() => getCountrySearchOptions(), []);
  const stateOptions = useMemo(() => getStateSearchOptionsForCountry(country), [country]);
  const postalCodeOptions = useMemo(() => getPostalCodeSearchOptions(country, state), [country, state]);
  const activeCurrencies = useMemo(
    () => currenciesQuery.data?.items.filter((item) => item.is_active !== false) ?? [],
    [currenciesQuery.data?.items],
  );
  const currencyValue = activeCurrencies.some((item) => item.code === currency)
    ? currency
    : activeCurrencies.some((item) => item.code === currenciesQuery.data?.base_currency)
      ? currenciesQuery.data?.base_currency ?? ""
      : "";
  const currencyOptions = useMemo<SearchableSelectOption[]>(() => {
    return activeCurrencies.map((item) => ({
      value: item.code,
      label: item.name ? `${item.code} — ${item.name}` : item.code,
      keywords: [item.code, item.name],
    }));
  }, [activeCurrencies]);
  const enterpriseOptions = useMemo<SearchableSelectOption[]>(() => [
    { value: "", label: t("taxTest.platformLocation") },
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({
      value: tenant.id,
      label: tenant.name,
      keywords: [tenant.id],
    })),
  ], [tenantsQuery.data?.items, t]);
  const taxClassOptions = useMemo<SearchableSelectOption[]>(() => {
    const options = (classesQuery.data?.items ?? []).map((item) => ({
      value: item.code,
      label: item.name,
      keywords: [item.code, item.name],
    }));
    if (taxClass && !options.some((option) => option.value === taxClass)) {
      options.push({ value: taxClass, label: t("taxTest.currentClassUnavailable"), keywords: [] });
    }
    return options;
  }, [classesQuery.data?.items, taxClass, t]);
  const selectedTaxClass = classesQuery.data?.items.some((item) => item.code === taxClass) ? taxClass : "";
  const requiresPostalCode = country === "US" && providerQuery.data?.provider === "stripe_tax";
  const requiresTaxClass = classesQuery.data?.require_tax_class === true;
  const validAmount = isPositiveTaxTestAmount(amount);
  const mutation = useMutation({
    mutationFn: () => testTaxCalculation({
      country,
      state: state || undefined,
      postal_code: postalCode || undefined,
      address_line1: addressLine1.trim() || undefined,
      city: city.trim() || undefined,
      tax_class: selectedTaxClass || undefined,
      amount: amount.trim(),
      currency: currencyValue,
      is_business: isBusiness,
      tax_id: taxId.trim() || null,
      tax_exempt: taxExempt,
      tenant_id: enterpriseId || undefined,
      allow_fallback: providerQuery.data?.provider === "stripe_tax"
        && providerQuery.data.fallback_policy === "manual_fallback"
        && allowFallback,
    }, platformCommerceRequest),
    onSuccess: (data) => {
      setResult(data);
    },
  });

  const runCalculation = () => {
    if (!validAmount) {
      setAmountError(true);
      return;
    }
    if (requiresPostalCode && !postalCode.trim()) {
      setPostalCodeError(true);
      return;
    }
    if (requiresTaxClass && !selectedTaxClass) {
      setTaxClassError(true);
      return;
    }
    setAmountError(false);
    setPostalCodeError(false);
    setTaxClassError(false);
    setResult(null);
    mutation.mutate();
  };

  return (
    <section className={card} aria-labelledby="tax-test-title">
      <h2 id="tax-test-title" className="text-lg font-bold text-[#06201c]">{t("taxTest.title")}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.enterprise")}
          <SearchableSelectField value={enterpriseId} options={enterpriseOptions} placeholder={t("taxTest.enterprisePlaceholder")} onChange={setEnterpriseId} descriptionId={`${fieldId}-enterprise-help`} />
          <span id={`${fieldId}-enterprise-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.enterpriseHelp")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.country")}
          <SearchableSelectField value={country} options={countryOptions} placeholder={t("countrySearchPlaceholder")} onChange={(value) => {
            if (value !== country) {
              setCountry(value);
              setState("");
              setPostalCode("");
            }
          }} descriptionId={`${fieldId}-country-help`} />
          <span id={`${fieldId}-country-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.countryHelp")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.state")}
          <SearchableSelectField value={state} options={stateOptions} disabled={!country} placeholder={t("stateSearchPlaceholder")} allowCustomValue onChange={(value) => {
            const nextState = value.toUpperCase();
            if (nextState !== state) setPostalCode("");
            setState(nextState);
          }} descriptionId={`${fieldId}-state-help`} />
          <span id={`${fieldId}-state-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.stateHelp")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.postalCode")}
          <SearchableSelectField value={postalCode} options={postalCodeOptions} disabled={!country} placeholder={t("taxTest.postalCodePlaceholder")} allowCustomValue onChange={(value) => {
            setPostalCode(value.toUpperCase());
            setPostalCodeError(false);
          }} descriptionId={`${fieldId}-postal-code-help`} />
          <span id={`${fieldId}-postal-code-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.postalCodeHelp")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.addressLine1")}
          <input value={addressLine1} maxLength={255} onChange={(event) => setAddressLine1(event.target.value)} placeholder={t("taxTest.addressLine1Placeholder")} aria-describedby={`${fieldId}-address-help`} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
          <span id={`${fieldId}-address-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.addressLine1Help")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.city")}
          <input value={city} maxLength={100} onChange={(event) => setCity(event.target.value)} placeholder={t("taxTest.cityPlaceholder")} aria-describedby={`${fieldId}-city-help`} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
          <span id={`${fieldId}-city-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.cityHelp")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.taxClass")}
          <SearchableSelectField value={taxClass} options={taxClassOptions} disabled={classesQuery.isPending || classesQuery.isError} placeholder={t("taxTest.noTaxClass")} onChange={(value) => {
            setTaxClass(value);
            setTaxClassError(false);
          }} descriptionId={`${fieldId}-tax-class-help`} />
          <span id={`${fieldId}-tax-class-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.taxClassHelp")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.amount")}
          <input inputMode="decimal" value={amount} aria-invalid={amountError} onChange={(event) => {
            setAmount(event.target.value);
            setAmountError(false);
          }} placeholder={t("taxTest.amountPlaceholder")} aria-describedby={`${fieldId}-amount-help`} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
          <span id={`${fieldId}-amount-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.amountHelp")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.currency")}
          <SearchableSelectField value={currencyValue} options={currencyOptions} disabled={currenciesQuery.isPending || currenciesQuery.isError || currencyOptions.length === 0} placeholder={t("currencySearchPlaceholder")} onChange={setCurrency} descriptionId={`${fieldId}-currency-help`} />
          <span id={`${fieldId}-currency-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.currencyHelp")}</span>
        </label>
        <label className="flex items-start gap-2 pt-2 text-sm text-[#31594d] sm:pt-7">
          <input type="checkbox" checked={isBusiness} onChange={(event) => setIsBusiness(event.target.checked)} aria-describedby={`${fieldId}-business-help`} />
          <span>{t("taxTest.isBusiness")}<span id={`${fieldId}-business-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.businessHelp")}</span></span>
        </label>
        <label className="flex items-start gap-2 pt-2 text-sm text-[#31594d] sm:pt-7">
          <input type="checkbox" checked={taxExempt} onChange={(event) => setTaxExempt(event.target.checked)} aria-describedby={`${fieldId}-exemption-help`} />
          <span>{t("taxTest.approvedExemption")}<span id={`${fieldId}-exemption-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.approvedExemptionHelp")}</span></span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("taxTest.taxId")}
          <input value={taxId} onChange={(event) => setTaxId(event.target.value)} placeholder={t("taxTest.taxIdPlaceholder")} aria-describedby={`${fieldId}-tax-id-help`} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
          <span id={`${fieldId}-tax-id-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.taxIdHelp")}</span>
        </label>
      </div>
      {amountError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("taxTest.invalidAmount")}</p> : null}
      {postalCodeError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("taxTest.requiredPostalCode")}</p> : null}
      {taxClassError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("taxTest.requiredTaxClass")}</p> : null}
      {currenciesQuery.isPending ? <p className="mt-2 text-sm text-[#52736a]" role="status">{t("taxTest.currenciesLoading")}</p> : null}
      {currenciesQuery.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("currencyLoadError")} <button type="button" onClick={() => void currenciesQuery.refetch()} className="underline">{t("retry")}</button></p> : null}
      {!currenciesQuery.isPending && !currenciesQuery.isError && currencyOptions.length === 0 ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("taxTest.currenciesUnavailable")}</p> : null}
      {classesQuery.isPending ? <p className="mt-2 text-sm text-[#52736a]" role="status">{t("taxTest.taxClassesLoading")}</p> : null}
      {classesQuery.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("taxTest.taxClassesLoadFailed")} <button type="button" onClick={() => void classesQuery.refetch()} className="underline">{t("retry")}</button></p> : null}
      {tenantsQuery.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("taxTest.enterprisesLoadFailed")}</p> : null}
      {tenantsQuery.isPending ? <p className="mt-2 text-sm text-[#52736a]" role="status">{t("taxTest.enterprisesLoading")}</p> : null}
      {classesQuery.data?.require_tax_class ? <p className="mt-2 text-xs text-[#52736a]">{t("taxTest.taxClassRequiredHelp")}</p> : null}
      {providerQuery.data?.provider === "stripe_tax" && providerQuery.data.fallback_policy === "manual_fallback" ? (
        <label className="mt-3 flex items-start gap-2 text-sm text-[#31594d]">
          <input type="checkbox" checked={allowFallback} onChange={(event) => setAllowFallback(event.target.checked)} aria-describedby={`${fieldId}-fallback-help`} />
          <span>{t("taxTest.allowFallback")}<span id={`${fieldId}-fallback-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxTest.allowFallbackHelp")}</span></span>
        </label>
      ) : null}
      <button type="button" disabled={mutation.isPending || !country || !validAmount || !currencyValue || currenciesQuery.isError || currenciesQuery.isPending || classesQuery.isError || classesQuery.isPending} onClick={runCalculation} className="mt-4 w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60 sm:w-auto">
        {mutation.isPending ? t("taxTest.running") : t("taxTest.run")}
      </button>
      {!country || !amount ? <p className="mt-2 text-xs text-[#52736a]">{t("taxTest.requiredFields")}</p> : null}
      {mutation.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{t(getTaxTestErrorMessageKey(mutation.error))}</p> : null}
      {result ? <TaxCalculationResult result={result} /> : null}
    </section>
  );
}

function TaxCalculationResult({ result }: { result: TaxProviderTestResponse }) {
  const { t } = useTranslation("platformTaxRules");
  const sourceKey = result.tax_source === "third_party"
    ? "providers.stripeTax"
    : result.tax_source === "manual_fallback"
      ? "providers.manualFallback"
      : result.tax_source === "manual"
        ? "providers.manual"
        : "notAvailable";
  const currency = result.currency ?? "";
  const formatAmount = (amount?: string | null) => (amount != null && amount !== "" ? `${amount} ${currency}`.trim() : "—");
  const taxLines = Array.isArray(result.tax_lines) ? result.tax_lines : [];
  const errorText = result.error ? t(getTaxTestErrorMessageKey(result.error)) : null;
  const warnings = (result.warnings ?? []).map(getTaxTestWarningMessageKey);
  return (
    <div className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4 text-sm">
      <h3 className={`font-semibold ${result.ok ? "text-[#167550]" : "text-[#b42318]"}`} role={result.ok ? "status" : "alert"}>{result.ok ? t("taxTest.succeeded") : t("taxTest.failed")}</h3>
      {errorText ? <p className="mt-2 rounded-lg border border-[#f3d0cb] bg-[#fff7f6] px-3 py-2 text-sm text-[#b42318]" role="alert">{errorText}</p> : null}
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        <ResultField label={t("taxTest.calculationMethod")} value={t(`taxTest.${sourceKey}`)} />
        <ResultField label={t("taxTest.subtotal")} value={formatAmount(result.subtotal)} />
        <ResultField label={t("taxTest.taxTotal")} value={formatAmount(result.tax_total)} />
        <ResultField label={t("taxTest.grandTotal")} value={formatAmount(result.grand_total)} />
        <ResultField label={t("taxTest.taxExempt")} value={t(result.tax_exempt ? "taxTest.yes" : "taxTest.no")} />
        <ResultField label={t("taxTest.reverseCharge")} value={t(result.reverse_charge ? "taxTest.yes" : "taxTest.no")} />
      </dl>
      {taxLines.length ? (
        <div className="mt-3 overflow-x-auto">
          <h4 className="mb-1 font-semibold text-[#31594d]">{t("taxTest.breakdown")}</h4>
          <table className="min-w-[700px] w-full text-left text-xs">
            <thead><tr>{["name", "type", "rate", "taxableAmount", "taxAmount", "jurisdiction"].map((key) => <th key={key} className="px-2 py-1">{t(`taxTest.${key}`)}</th>)}</tr></thead>
            <tbody>{taxLines.map((line, index) => <tr key={`${line.name}-${line.tax_type}-${index}`} className="border-t border-[#edf3f0]">
              <td className="px-2 py-1">{line.name}</td><td className="px-2 py-1">{formatLabel(line.tax_type)}</td><td className="px-2 py-1">{line.rate}</td><td className="px-2 py-1">{formatAmount(line.taxable_amount)}</td><td className="px-2 py-1">{formatAmount(line.amount)}</td><td className="px-2 py-1">{[line.jurisdiction.country, line.jurisdiction.state].filter(Boolean).join(" · ") || "—"}</td>
            </tr>)}</tbody>
          </table>
        </div>
      ) : <p className="mt-2 text-xs text-[#52736a]">{t("taxTest.noLines")}</p>}
      {warnings.length ? <ul className="mt-2 list-disc pl-5 text-xs text-[#7f2f28]">{warnings.map((key, index) => <li key={`${key}-${index}`}>{t(key)}</li>)}</ul> : null}
    </div>
  );
}

function formatLabel(value: string): string {
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function ResultField({ label, value }: { label: string; value: string }) {
  return <div><dt className="font-semibold text-[#31594d]">{label}</dt><dd className="break-words text-[#06201c]">{value}</dd></div>;
}
