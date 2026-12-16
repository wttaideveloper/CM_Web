"use client";

import { useId, useMemo, useState } from "react";
import type { TaxClassOption } from "@ihp/commerce";
import { StatusPill } from "@ihp/ui";
import { useTranslation } from "react-i18next";

import SearchableSelectField from "./SearchableSelectField";
import { getCountrySearchOptions, getStateSearchOptionsForCountry } from "./tax-jurisdiction-options";
import { friendlyTaxClassLabel, mergeStripeTaxCategories, taxClassModuleLabel, type StripeTaxCategory } from "./stripe-tax-code-catalog";
import { TAX_REGISTRATION_TYPES, type EditableTaxRegistration } from "./platform-tax-registration";

export function PlatformTaxRegistrationsEditor({
  registrations,
  onChange,
}: {
  registrations: readonly EditableTaxRegistration[];
  onChange: (next: EditableTaxRegistration[]) => void;
}) {
  const { t } = useTranslation("platformTaxRules");
  const fieldId = useId();
  const countryOptions = useMemo(() => getCountrySearchOptions(), []);
  const changeCountry = (index: number, country: string) => {
    onChange(registrations.map((row, idx) =>
      idx === index ? { ...row, country, state: country === row.country ? row.state : "" } : row,
    ));
  };
  const patchRow = (index: number, key: keyof EditableTaxRegistration, value: string) => {
    onChange(registrations.map((row, idx) => (idx === index ? { ...row, [key]: value } : row)));
  };

  return (
    <div className="mt-4 space-y-3 border-t border-[#edf3f0] pt-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#06201c]">{t("taxConfig.registrationTracker.title", { defaultValue: "Tax registration tracker" })}</h3>
          <p className="text-xs text-[#52736a]">{t("taxConfig.registrationTracker.description", { defaultValue: "Record registration details and expiry dates for reference. These records don't affect Stripe Tax; manage active registrations in the Stripe Dashboard." })}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange([...registrations, { country: "", state: "", type: "", number: "", valid_until: "" }])}
          className="w-full rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] sm:w-auto"
        >
          + {t("taxConfig.addRegistration")}
        </button>
      </div>
      {registrations.length === 0 ? (
        <p className="text-xs text-[#52736a]">{t("taxConfig.registrationTracker.noRecords", { defaultValue: "No registration records added." })}</p>
      ) : (
        <div className="space-y-2">
          {registrations.map((row, index) => {
            const stateOptions = getStateSearchOptionsForCountry(row.country);
            const registrationFieldId = `${fieldId}-${index}`;
            return (
            <div key={index} className="grid gap-2 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3 sm:grid-cols-2 lg:grid-cols-6">
              <label className="text-xs font-semibold text-[#31594d]">{t("taxConfig.registrationCountry")}
                <SearchableSelectField value={row.country} options={countryOptions} placeholder={t("countrySearchPlaceholder")} onChange={(value) => changeCountry(index, value)} descriptionId={`${registrationFieldId}-country-help`} />
                <span id={`${registrationFieldId}-country-help`} className="mt-1 block font-normal text-[#52736a]">{t("taxConfig.registrationCountryHelp")}</span>
              </label>
              <label className="text-xs font-semibold text-[#31594d]">{t("taxConfig.registrationState")}
                <SearchableSelectField
                  value={row.state}
                  options={stateOptions}
                  placeholder={t("stateSearchPlaceholder")}
                  allowCustomValue
                  onChange={(value) => patchRow(index, "state", value.toUpperCase())}
                  descriptionId={`${registrationFieldId}-state-help`}
                />
                <span id={`${registrationFieldId}-state-help`} className="mt-1 block font-normal text-[#52736a]">{t("taxConfig.registrationStateHelp")}</span>
              </label>
              <label className="text-xs font-semibold text-[#31594d]">{t("taxConfig.registrationType")}
                <select value={row.type} onChange={(event) => patchRow(index, "type", event.target.value)} aria-describedby={`${registrationFieldId}-type-help`} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2.5 text-xs">
                  <option value="">{t("taxConfig.selectRegistrationType")}</option>
                  {TAX_REGISTRATION_TYPES.map((type) => <option key={type} value={type}>{t(`taxConfig.registrationTypes.${type}`)}</option>)}
                </select>
                <span id={`${registrationFieldId}-type-help`} className="mt-1 block font-normal text-[#52736a]">{t("taxConfig.registrationTypeHelp")}</span>
              </label>
              <label className="text-xs font-semibold text-[#31594d]">{t("taxConfig.registrationNumber")}
                <input value={row.number} maxLength={60} onChange={(e) => patchRow(index, "number", e.target.value)} placeholder={t("taxConfig.registrationNumberPlaceholder")} aria-describedby={`${registrationFieldId}-number-help`} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2.5 text-xs placeholder:text-[#52736a]" />
                <span id={`${registrationFieldId}-number-help`} className="mt-1 block font-normal text-[#52736a]">{t("taxConfig.registrationNumberHelp")}</span>
              </label>
              <label className="text-xs font-semibold text-[#31594d]">{t("taxConfig.registrationValidUntil")}
                <input type="date" value={row.valid_until} onChange={(e) => patchRow(index, "valid_until", e.target.value)} aria-describedby={`${registrationFieldId}-valid-until-help`} className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2.5 text-xs" />
                <span id={`${registrationFieldId}-valid-until-help`} className="mt-1 block font-normal text-[#52736a]">{t("taxConfig.registrationValidUntilHelp")}</span>
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => onChange(registrations.filter((_, idx) => idx !== index))}
                  className="w-full rounded-full border border-[#f3d5d1] px-3 py-1.5 text-xs font-semibold text-[#b42318] sm:w-auto"
                >
                  {t("taxConfig.removeRegistration")}
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}
      <p className="text-xs leading-5 text-[#52736a]">{t("taxConfig.registrationTracker.notice", { defaultValue: "This internal list tracks registration details and expiry dates; it does not activate Stripe Tax registrations. Manage active registrations in the Stripe Dashboard." })}</p>
    </div>
  );
}

export function PlatformTaxCodesEditor({
  taxClasses,
  taxCodes,
  onChange,
}: {
  taxClasses: readonly TaxClassOption[];
  taxCodes: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  const keys = Array.from(new Set([...taxClasses.map((c) => c.code), ...Object.keys(taxCodes)]));
  if (keys.length === 0) return null;
  const categories = mergeStripeTaxCategories(taxClasses);

  return (
    <section className="mt-4 space-y-4 border-t border-[#edf3f0] pt-4" aria-labelledby="stripe-tax-code-title">
      <div className="rounded-xl bg-[#f4faf7] p-4">
        <h3 id="stripe-tax-code-title" className="text-sm font-bold text-[#06201c]">Stripe Tax Code Mapping</h3>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-[#52736a]">Choose the Stripe category that best describes each offering. These mappings help Stripe apply the correct local tax treatment.</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {keys.map((code) => <TaxCodeMappingRow key={code} code={code} meta={taxClasses.find((item) => item.code === code)} categories={categories} value={taxCodes[code] ?? taxClasses.find((item) => item.code === code)?.stripe_tax_code ?? ""} onChange={(value) => onChange({ ...taxCodes, [code]: value })} />)}
      </div>
    </section>
  );
}

function TaxCodeMappingRow({ code, meta, categories, value, onChange }: { code: string; meta?: TaxClassOption; categories: readonly StripeTaxCategory[]; value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation("platformTaxRules");
  const knownCategory = categories.some((category) => category.code === value);
  const [customSelected, setCustomSelected] = useState(!knownCategory && Boolean(value));
  const isCustom = customSelected || (!knownCategory && Boolean(value));
  const selection = isCustom ? "__custom__" : knownCategory ? value : "";
  const categoryOptions = categories.map((category) => ({
    value: category.code,
    label: category.label,
    keywords: [category.code, category.label],
  }));
  categoryOptions.push({ value: "__custom__", label: t("taxMapping.custom"), keywords: ["txcd"] });
  const modules = meta?.default_for ?? meta?.default_modules ?? [];
  const classLabel = friendlyTaxClassLabel(meta?.label ?? meta?.name ?? code);
  const backendCode = meta?.stripe_tax_code ?? meta?.stripe_code ?? null;
  const isDefaultMapping = Boolean(value && meta?.code_confirmed === true && value === backendCode);
  return (
    <div className="rounded-xl border border-[#d7e5df] bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-[#06201c]">{classLabel}</p>
          <p className="mt-0.5 text-xs text-[#52736a]">{modules.length ? `${t("taxMapping.usedFor")} ` : ""}{modules.map(taxClassModuleLabel).join(", ") || t("taxMapping.generalOfferings")}</p>
        </div>
        <StatusPill status={value ? "active" : "pending"} label={value ? t("taxMapping.mapped") : t("taxMapping.needsSelection")} />
      </div>
      <label className="mt-3 block text-xs font-semibold text-[#31594d]">{t("taxMapping.category")}
        <SearchableSelectField value={selection} options={categoryOptions} placeholder={t("taxMapping.category")} onChange={(nextValue) => {
          if (nextValue === "__custom__") {
            setCustomSelected(true);
            if (knownCategory) onChange("");
            return;
          }
          setCustomSelected(false);
          onChange(nextValue);
        }} />
      </label>
      {isCustom ? <label className="mt-2 block text-xs font-semibold text-[#31594d]">{t("taxMapping.custom")}<input value={value} onChange={(event) => onChange(event.target.value)} placeholder={t("taxMapping.customPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#c7dcd3] bg-white px-3 font-mono text-sm font-normal text-[#06201c] placeholder:text-[#52736a] outline-none transition focus:border-[#1f6a58] focus:ring-2 focus:ring-[#bce8d1]" /></label> : null}
      <p className={`mt-2 text-xs ${isDefaultMapping ? "text-[#167550]" : "text-[#8a5300]"}`}>{isDefaultMapping
        ? t("taxMapping.defaultMapping", { defaultValue: "Built-in mapping" })
        : t("taxMapping.financeReviewNeeded", { defaultValue: "Finance confirmation needed" })}</p>
      <p className="mt-1 text-[11px] leading-4 text-[#8a5300]">{isDefaultMapping
        ? t("taxMapping.defaultMappingNote", { defaultValue: "This is the built-in category, not a recorded Finance approval. Confirm it fits your business before live use." })
        : t("taxMapping.financeReviewNote", { defaultValue: "This category has not been confirmed by Finance. Review it before relying on it for live tax." })}</p>
      {value ? <p className="mt-2 text-[11px] leading-4 text-[#52736a]">{categories.find((category) => category.code === value)?.description ?? t("taxMapping.customCategorySelected")}</p> : null}
    </div>
  );
}
