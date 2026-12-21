"use client";

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { CurrencyResponse } from "@ihp/commerce";
import type {
  CountryRule,
  ProfessionConfig,
  VerificationFeeSettings,
} from "@ihp/physician-onboarding/types";
import SearchableSelectField, {
  type SearchableSelectOption,
} from "../SearchableSelectField";

interface Props {
  form: VerificationFeeSettings;
  countries: CountryRule[];
  professions: ProfessionConfig[];
  currencies: readonly CurrencyResponse[];
  countriesLoading: boolean;
  professionsLoading: boolean;
  currenciesLoading: boolean;
  currenciesError: boolean;
  listError: boolean;
  onUpdate: (patch: Partial<VerificationFeeSettings>) => void;
  onToggleListValue: (
    field: "waived_countries" | "waived_professions",
    value: string,
  ) => void;
  onRetryCurrencies: () => void;
  onRetryLists: () => void;
}

const inputClass =
  "w-full rounded-xl border border-[#e1ebe6] bg-white px-3 py-2 text-sm text-[#06201c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58]";

/** Edits fee rules and their country/profession waiver lists. */
export function VerificationFeeFields({
  form,
  countries,
  professions,
  currencies,
  countriesLoading,
  professionsLoading,
  currenciesLoading,
  currenciesError,
  listError,
  onUpdate,
  onToggleListValue,
  onRetryCurrencies,
  onRetryLists,
}: Props) {
  const { t } = useTranslation("physicianOnboarding");
  const currencyOptions = useMemo<SearchableSelectOption[]>(() => {
    const active = currencies.filter((currency) => currency.is_active);
    const items: SearchableSelectOption[] = [
      {
        value: "",
        label: t("setup.feeUseBaseCurrency"),
        keywords: ["base", "default"],
      },
      ...active.map((currency) => ({
        value: currency.code,
        label: `${currency.code} — ${currency.name}`,
        keywords: [currency.code, currency.name],
      })),
    ];
    if (
      form.currency &&
      !active.some((currency) => currency.code === form.currency)
    ) {
      items.push({
        value: form.currency,
        label: form.currency,
        keywords: [form.currency],
      });
    }
    return items;
  }, [currencies, form.currency, t]);

  return (
    <>
      {listError && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <span>{t("errors.generic")}</span>
          <button
            type="button"
            onClick={onRetryLists}
            className="rounded-lg border border-red-300 px-3 py-1 font-medium"
          >
            {t("common.retry")}
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-6 text-sm text-[#06201c]">
        <label htmlFor="fee-enabled" className="flex items-center gap-2 font-medium">
          <input
            id="fee-enabled"
            type="checkbox"
            checked={form.enabled}
            onChange={(event) => onUpdate({ enabled: event.target.checked })}
          />
          {t("setup.feeEnabled")}
        </label>
        <label htmlFor="fee-tax" className="flex items-center gap-2">
          <input
            id="fee-tax"
            type="checkbox"
            checked={form.prices_include_tax}
            onChange={(event) =>
              onUpdate({ prices_include_tax: event.target.checked })
            }
          />
          {t("setup.feePricesIncludeTax")}
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label
            htmlFor="fee-amount"
            className="mb-1 block text-xs font-medium text-[#52736a]"
          >
            {t("setup.feeAmount")}
          </label>
          <input
            id="fee-amount"
            type="number"
            step="0.01"
            min={0}
            placeholder={t("setup.placeholders.feeAmount")}
            value={form.amount}
            onChange={(event) =>
              onUpdate({
                amount: event.target.value === "" ? 0 : Number(event.target.value),
              })
            }
            className={inputClass}
          />
          <p className="mt-1 text-xs text-[#52736a]">
            {t("setup.help.feeAmount")}
          </p>
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-[#52736a]">
            {t("setup.feeCurrency")}
          </span>
          <SearchableSelectField
            value={form.currency ?? ""}
            options={currencyOptions}
            placeholder={t("setup.feeCurrencyPlaceholder")}
            disabled={currenciesLoading}
            descriptionId="fee-currency-help"
            onChange={(next) =>
              onUpdate({ currency: next ? next.toUpperCase() : null })
            }
          />
          {currenciesError ? (
            <div
              role="alert"
              className="mt-1 flex items-center justify-between gap-2 text-xs text-[#b42318]"
            >
              <span>{t("setup.feeCurrencyError")}</span>
              <button
                type="button"
                onClick={onRetryCurrencies}
                className="rounded-xl border border-[#d8e4df] bg-white px-2.5 py-1 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
              >
                {t("common.retry")}
              </button>
            </div>
          ) : null}
          <p id="fee-currency-help" className="mt-1 text-xs text-[#52736a]">
            {t("setup.help.feeCurrency")}
          </p>
        </div>
        <div>
          <label
            htmlFor="fee-collect-before"
            className="mb-1 block text-xs font-medium text-[#52736a]"
          >
            {t("setup.feeCollectBefore")}
          </label>
          <select
            id="fee-collect-before"
            value={form.collect_before}
            onChange={(event) =>
              onUpdate({
                collect_before:
                  event.target.value === "approval" ? "approval" : "submit",
              })
            }
            className={inputClass}
          >
            <option value="submit">{t("setup.feeCollectSubmit")}</option>
            <option value="approval">{t("setup.feeCollectApproval")}</option>
          </select>
          <p className="mt-1 text-xs text-[#52736a]">
            {t("setup.help.feeCollectBefore")}
          </p>
        </div>
      </div>

      <div>
        <label
          htmlFor="fee-desc"
          className="mb-1 block text-xs font-medium text-[#52736a]"
        >
          {t("setup.feeDescription")}
        </label>
        <input
          id="fee-desc"
          placeholder={t("setup.placeholders.feeDescription")}
          value={form.description}
          onChange={(event) => onUpdate({ description: event.target.value })}
          className={inputClass}
        />
        <p className="mt-1 text-xs text-[#52736a]">
          {t("setup.help.feeDescription")}
        </p>
      </div>

      <div className="grid gap-4 border-t border-[#e1ebe6] pt-4 md:grid-cols-2">
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase text-[#52736a]">
            {t("setup.feeWaivedCountries")}
          </legend>
          {countriesLoading ? (
            <p className="text-sm text-[#52736a]">{t("common.loading")}</p>
          ) : (
            <div className="flex flex-wrap gap-3 text-sm text-[#06201c]">
              {countries.map((country) => (
                <label key={country.country} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={form.waived_countries.includes(country.country)}
                    onChange={() =>
                      onToggleListValue("waived_countries", country.country)
                    }
                  />
                  {country.country_name} ({country.country})
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase text-[#52736a]">
            {t("setup.feeWaivedProfessions")}
          </legend>
          {professionsLoading ? (
            <p className="text-sm text-[#52736a]">{t("common.loading")}</p>
          ) : (
            <div className="flex flex-wrap gap-3 text-sm text-[#06201c]">
              {professions.map((profession) => (
                <label key={profession.code} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={form.waived_professions.includes(profession.code)}
                    onChange={() =>
                      onToggleListValue("waived_professions", profession.code)
                    }
                  />
                  {profession.label}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      </div>
    </>
  );
}
