"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { updateWiseSettings, type WiseFundingMode, type WiseStatus } from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformWiseErrorNotice from "./PlatformWiseErrorNotice";
import SearchableSelectField from "./SearchableSelectField";
import { usePlatformWiseSelectOptions } from "./platform-wise-select-options";

const buttonClass = "rounded-full border border-[#d7e5df] px-3 py-2 text-sm font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-45";

/** Allows a Super Admin to update the documented Wise country, currency, funding, and exclusion settings. */
export default function PlatformWiseSettingsCard({ status }: { status: WiseStatus }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const { currenciesQuery, currencyOptions, countryOptions } = usePlatformWiseSelectOptions();
  const [country, setCountry] = useState(status.configured_account_country ?? "");
  const [targetCurrency, setTargetCurrency] = useState(status.configured_target_sweep_currency ?? "");
  const [fundingMode, setFundingMode] = useState<WiseFundingMode>(status.wise_funding_mode);
  const [unsupportedCountries, setUnsupportedCountries] = useState(() => status.unsupported_countries.map((countryCode) => countryCode.toUpperCase()));
  const [countryReset, setCountryReset] = useState(status.configured_account_country === null);
  const [currencyReset, setCurrencyReset] = useState(status.configured_target_sweep_currency === null);
  const [countryToAdd, setCountryToAdd] = useState("");
  const countrySelectOptions = useMemo(() => withCurrentOption(countryOptions, country), [countryOptions, country]);
  const currencySelectOptions = useMemo(() => withCurrentOption(currencyOptions, targetCurrency), [currencyOptions, targetCurrency]);
  const unsupportedCountryOptions = useMemo(
    () => countryOptions.filter((option) => !unsupportedCountries.includes(option.value)),
    [countryOptions, unsupportedCountries],
  );

  const saveMutation = useMutation({
    mutationFn: () => updateWiseSettings({
      wise_account_country: countryReset ? null : country.trim().toUpperCase(),
      wise_target_sweep_currency: currencyReset ? null : targetCurrency.trim().toUpperCase(),
      wise_funding_mode: fundingMode,
      unsupported_countries: unsupportedCountries,
    }, platformCommerceRequest),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "wise", "status"] });
    },
  });

  const addCountry = () => {
    if (!countryToAdd || unsupportedCountries.includes(countryToAdd)) return;
    setUnsupportedCountries((current) => [...current, countryToAdd]);
    setCountryToAdd("");
  };
  const valid = (countryReset || /^[A-Z]{2}$/i.test(country.trim()))
    && (currencyReset || /^[A-Z]{3}$/i.test(targetCurrency.trim()));
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (valid && !saveMutation.isPending) saveMutation.mutate();
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="wise-settings-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="wise-settings-title" className="text-base font-bold text-[#06201c]">{t("commerceWise.status.title")}</h2>
          <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
            <StatusBadge label={status.configured ? t("commerceWise.status.configured") : t("commerceWise.status.notConfigured")} />
            <StatusBadge label={status.reachable ? t("commerceWise.status.reachable") : t("commerceWise.status.unreachable")} />
            <StatusBadge label={status.mode === "live" ? t("commerceWise.status.live") : t("commerceWise.status.sandbox")} />
            <StatusBadge label={status.sweeps_supported ? t("commerceWise.status.sweepsSupported") : t("commerceWise.status.sweepsUnsupported")} />
          </div>
        </div>
      </div>

      {!status.configured ? (
        <p className="mt-4 rounded-xl border border-[#d7e5df] bg-[#f7fbf8] p-3 text-sm text-[#31594d]" role="status">
          {t("commerceWise.status.setupPending")}
        </p>
      ) : null}
      {!status.sweeps_supported ? (
        <p className="mt-3 rounded-xl bg-[#fff8e8] p-3 text-sm text-[#765b1d]">
          {t("commerceWise.status.unsupported", { reason: status.unsupported_reason ?? t("commerceWise.details.notAvailable") })}
        </p>
      ) : null}
      {status.warnings.length ? (
        <div className="mt-3 rounded-xl bg-[#fff8e8] p-3 text-sm text-[#765b1d]">
          <p className="font-semibold">{t("commerceWise.status.warnings")}</p>
          <ul className="mt-1 list-inside list-disc">{status.warnings.map((warning, index) => <li key={`${warning}-${index}`}>{warning}</li>)}</ul>
        </div>
      ) : null}

      <form className="mt-5 space-y-4" onSubmit={save}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[#31594d]">
            {t("commerceWise.status.country")}
            <SearchableSelectField
              value={countryReset ? "" : country}
              options={countrySelectOptions}
              placeholder={t("commerceWise.status.countryPlaceholder")}
              onChange={(value) => { setCountry(value); setCountryReset(false); saveMutation.reset(); }}
            />
            <button type="button" className={`${buttonClass} mt-2`} onClick={() => { setCountry(""); setCountryReset(true); }}>
              {t("commerceWise.status.countryReset")}
            </button>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("commerceWise.status.targetCurrency")}
            <SearchableSelectField
              value={currencyReset ? "" : targetCurrency}
              options={currencySelectOptions}
              disabled={currenciesQuery.isPending || currenciesQuery.isError || currencyOptions.length === 0}
              placeholder={t("commerceWise.status.currencyPlaceholder")}
              onChange={(value) => { setTargetCurrency(value); setCurrencyReset(false); saveMutation.reset(); }}
            />
            <button type="button" className={`${buttonClass} mt-2`} onClick={() => { setTargetCurrency(""); setCurrencyReset(true); }}>
              {t("commerceWise.status.currencyReset")}
            </button>
          </label>
        </div>
        <label className="block text-sm font-semibold text-[#31594d]">
          {t("commerceWise.status.fundingMode")}
          <SearchableSelectField
            value={fundingMode}
            options={[
              { value: "manual", label: t("commerceWise.status.manual") },
              { value: "gateway_settlement", label: t("commerceWise.status.gatewaySettlement") },
            ]}
            placeholder={t("commerceWise.status.fundingMode")}
            onChange={(value) => { if (value === "manual" || value === "gateway_settlement") setFundingMode(value); }}
          />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("commerceWise.status.fundingModeNote")}</span>
        </label>
        <div>
          <p className="text-sm font-semibold text-[#31594d]">{t("commerceWise.status.unsupportedCountries")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {unsupportedCountries.map((code) => (
              <span key={code} className="inline-flex items-center gap-1 rounded-full bg-[#edf5f1] px-3 py-1 text-sm text-[#31594d]">
                {code}
                <button type="button" className="rounded-full px-1 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58]" aria-label={t("commerceWise.status.removeCountry", { country: code })} onClick={() => setUnsupportedCountries((current) => current.filter((value) => value !== code))}>×</button>
              </span>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <div className="min-w-0 flex-1">
              <SearchableSelectField value={countryToAdd} options={unsupportedCountryOptions} placeholder={t("commerceWise.status.unsupportedCountriesPlaceholder")} onChange={setCountryToAdd} />
            </div>
            <button type="button" className={buttonClass} onClick={addCountry} disabled={!countryToAdd}>{t("commerceWise.status.addCountry")}</button>
          </div>
        </div>
        <dl className="grid gap-2 rounded-xl bg-[#f7fbf8] p-3 text-sm sm:grid-cols-2">
          <div><dt className="font-semibold text-[#31594d]">{t("commerceWise.status.countrySource")}</dt><dd className="text-[#52736a]">{status.wise_account_country_source ?? t("commerceWise.details.notAvailable")}</dd></div>
          <div><dt className="font-semibold text-[#31594d]">{t("commerceWise.status.currencySource")}</dt><dd className="text-[#52736a]">{status.wise_target_sweep_currency_source ?? t("commerceWise.details.notAvailable")}</dd></div>
        </dl>
        <p className="text-xs text-[#52736a]">{t("commerceWise.status.resetHint")}</p>
        {currenciesQuery.isPending ? <p role="status" className="text-sm text-[#52736a]">{t("commerceWise.status.loadingOptions")}</p> : null}
        {currenciesQuery.isError ? <p role="alert" className="text-sm text-[#9c2f24]">{t("commerceWise.status.currencyOptionsFailed")} <button type="button" onClick={() => void currenciesQuery.refetch()} className="underline">{t("commerceWise.balances.retry")}</button></p> : null}
        {currenciesQuery.isError ? <PlatformWiseErrorNotice error={currenciesQuery.error} /> : null}
        {saveMutation.isSuccess ? <p role="status" className="text-sm font-semibold text-[#1f6a58]">{t("commerceWise.status.saved")}</p> : null}
        {saveMutation.isError ? <PlatformWiseErrorNotice error={saveMutation.error} /> : null}
        <button type="submit" disabled={!valid || currenciesQuery.isPending || saveMutation.isPending} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45">
          {saveMutation.isPending ? t("commerceWise.status.saving") : t("commerceWise.status.save")}
        </button>
      </form>
    </section>
  );
}

function withCurrentOption(
  options: readonly { value: string; label: string; keywords?: readonly string[] }[],
  currentValue: string,
): { value: string; label: string; keywords?: readonly string[] }[] {
  return currentValue && !options.some((option) => option.value === currentValue)
    ? [...options, { value: currentValue, label: currentValue }]
    : [...options];
}

function StatusBadge({ label }: { label: string }) {
  return <span className="rounded-full bg-[#edf5f1] px-2.5 py-1 text-[#31594d]">{label}</span>;
}
