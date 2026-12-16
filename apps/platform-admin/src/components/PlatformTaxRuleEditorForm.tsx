"use client";

import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import SearchableSelectField from "./SearchableSelectField";
import { getCountrySearchOptions, getStateSearchOptionsForCountry } from "./tax-jurisdiction-options";
import { TAX_RULE_APPLIES_TO } from "./platform-tax-rule-editor";
import { friendlyTaxClassLabel } from "./stripe-tax-code-catalog";

interface PlatformTaxRuleEditorFormProps {
  editing: boolean;
  taxTypes: readonly string[];
  conditions: readonly string[];
  applicabilityOptions: readonly string[];
  taxType: string;
  name: string;
  country: string;
  state: string;
  rate: string;
  appliesTo: string;
  condition: string;
  validationError: string | null;
  savePending: boolean;
  saveErrorMessage: string | null;
  onTaxTypeChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onCountryChange: (value: string) => void;
  onStateChange: (value: string) => void;
  onRateChange: (value: string) => void;
  onAppliesToChange: (value: string) => void;
  onConditionChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export default function PlatformTaxRuleEditorForm(props: PlatformTaxRuleEditorFormProps) {
  const { t } = useTranslation("platformTaxRules");
  const fieldId = useId();
  const countryOptions = useMemo(() => getCountrySearchOptions(), []);
  const stateOptions = useMemo(() => getStateSearchOptionsForCountry(props.country), [props.country]);
  const categoryOptions = props.applicabilityOptions.filter((value) =>
    TAX_RULE_APPLIES_TO.includes(value as typeof TAX_RULE_APPLIES_TO[number]),
  );
  const taxClassOptions = props.applicabilityOptions.filter((value) =>
    !TAX_RULE_APPLIES_TO.includes(value as typeof TAX_RULE_APPLIES_TO[number]),
  );
  return (
    <div className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
      <h3 className="mb-3 text-sm font-bold text-[#06201c]">{t(props.editing ? "rules.editHeading" : "rules.createHeading")}</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-semibold text-[#31594d]">{t("rules.taxType")}
          <select value={props.taxType} disabled={props.editing} onChange={(event) => props.onTaxTypeChange(event.target.value)} aria-describedby={`${fieldId}-tax-type-help`} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm disabled:bg-[#f4faf7]">
            <option value="">{t("rules.selectTaxType")}</option>
            {props.taxTypes.map((value) => <option key={value} value={value}>{t(`rules.taxTypes.${value}`)}</option>)}
          </select>
          <span id={`${fieldId}-tax-type-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("rules.taxTypeHelper")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("rules.name")}<input value={props.name} onChange={(event) => props.onNameChange(event.target.value)} placeholder={t("rules.namePlaceholder")} aria-describedby={`${fieldId}-name-help`} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm placeholder:text-[#52736a]" /><span id={`${fieldId}-name-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("rules.nameHelper")}</span></label>
        <label className="text-sm font-semibold text-[#31594d]">{t("rules.country")}
          <SearchableSelectField value={props.country} options={countryOptions} disabled={props.editing} placeholder={t("countrySearchPlaceholder")} onChange={props.onCountryChange} descriptionId={`${fieldId}-country-help`} />
          <span id={`${fieldId}-country-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("rules.countryHelper")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("rules.state")}
          <SearchableSelectField value={props.state} options={stateOptions} disabled={props.editing} placeholder={t("stateSearchPlaceholder")} allowCustomValue onChange={(value) => props.onStateChange(value.toUpperCase())} descriptionId={`${fieldId}-state-help`} />
          <span id={`${fieldId}-state-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("rules.stateHelper")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("rules.rate")}<input inputMode="decimal" value={props.rate} onChange={(event) => props.onRateChange(event.target.value)} placeholder={t("rules.ratePlaceholder")} aria-describedby={`${fieldId}-rate-help`} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm placeholder:text-[#52736a]" /><span id={`${fieldId}-rate-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("rules.rateHelper")}</span></label>
        <label className="text-sm font-semibold text-[#31594d]">{t("rules.appliesTo")}
          <select value={props.appliesTo} onChange={(event) => props.onAppliesToChange(event.target.value)} aria-describedby={`${fieldId}-applies-to-help`} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
            <optgroup label={t("rules.applicabilityGroups.categories")}>
              {categoryOptions.map((value) => <option key={value} value={value}>{t(`rules.applicability.${value}`)}</option>)}
            </optgroup>
            {taxClassOptions.length > 0 ? (
              <optgroup label={t("rules.applicabilityGroups.taxClasses")}>
                {taxClassOptions.map((value) => <option key={value} value={value}>{friendlyTaxClassLabel(value)}</option>)}
              </optgroup>
            ) : null}
          </select>
          <span id={`${fieldId}-applies-to-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("rules.appliesToHelper")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("rules.condition")}
          <select value={props.condition} onChange={(event) => props.onConditionChange(event.target.value)} aria-describedby={`${fieldId}-condition-help`} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
            {props.conditions.map((value) => <option key={value} value={value}>{t(`rules.conditions.${value}`)}</option>)}
          </select>
          <span id={`${fieldId}-condition-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("rules.conditionHelper")}</span>
        </label>
      </div>
      {props.validationError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t(`rules.validation.${props.validationError}`)}</p> : null}
      {props.saveErrorMessage ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{props.saveErrorMessage}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={props.savePending} onClick={props.onSave} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{props.savePending ? t("rules.saving") : t(props.editing ? "rules.saveChanges" : "rules.create")}</button>
        <button type="button" onClick={props.onCancel} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d]">{t("rules.cancel")}</button>
      </div>
    </div>
  );
}
