"use client";

import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  EXTRA_FIELD_KEY_REGEX,
  ID_TYPE_CODE_REGEX,
  ISO2_REGEX,
} from "@ihp/physician-onboarding/types";
import {
  isPersonalIdExampleValid,
  isPortablePersonalIdPattern,
  isValidPersonalIdPattern,
} from "@ihp/physician-onboarding/id-pattern";
import type {
  CountryRule,
  CountryRuleInput,
} from "@ihp/physician-onboarding/types";
import SearchableSelectField from "../SearchableSelectField";
import {
  getCountryOptions,
  getCountrySearchOptions,
} from "../tax-jurisdiction-options";
import { CountryExtraFieldsEditor } from "./CountryExtraFieldsEditor";
import { CountryRuleFlags } from "./CountryRuleFlags";
import { CountryIdTypesEditor } from "./CountryIdTypesEditor";

interface CountryRuleEditorProps {
  initial?: CountryRule;
  onCancel: () => void;
  onRequestSave: (iso2: string, payload: CountryRuleInput) => void;
}

/** Edits all supported country credential and personal-ID requirements. */
export function CountryRuleEditor({
  initial,
  onCancel,
  onRequestSave,
}: CountryRuleEditorProps) {
  const { t } = useTranslation("physicianOnboarding");
  const countryOptions = useMemo(() => getCountrySearchOptions(), []);
  const countryNameByCode = useMemo(
    () => new Map(getCountryOptions().map((option) => [option.code, option.name])),
    [],
  );
  const [iso2, setIso2] = useState(initial?.country ?? "");
  const [rule, setRule] = useState<CountryRuleInput>(() =>
    initial
      ? {
          country_name: initial.country_name,
          authority_label: initial.authority_label,
          number_label: initial.number_label,
          number_pattern: initial.number_pattern ?? "",
          requires_expiry: initial.requires_expiry,
          requires_license_document: initial.requires_license_document,
          requires_identity_document: initial.requires_identity_document,
          extra_fields: initial.extra_fields.map((field) => ({ ...field })),
          requires_personal_id: initial.requires_personal_id,
          id_types: initial.id_types.map((idType) => ({ ...idType })),
          active: initial.active,
        }
      : {
          country_name: "",
          authority_label: "",
          number_label: "",
          number_pattern: "",
          requires_expiry: false,
          requires_license_document: true,
          requires_identity_document: true,
          extra_fields: [],
          requires_personal_id: true,
          id_types: [],
          active: false,
        },
  );
  const [error, setError] = useState<string | null>(null);
  const fieldClassName =
    "mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] outline-none placeholder:text-[#52736a] focus:border-[#1f6a58] focus:ring-2 focus:ring-[#bce8d1] disabled:cursor-not-allowed disabled:bg-[#f4faf7]";

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = iso2.trim().toUpperCase();
    if (!ISO2_REGEX.test(code)) {
      setError(t("setup.invalidIso2"));
      return;
    }

    const extraKeys = rule.extra_fields.map((field) => field.key.trim());
    if (
      rule.extra_fields.some(
        (field) =>
          !EXTRA_FIELD_KEY_REGEX.test(field.key.trim()) || !field.label.trim(),
      ) ||
      new Set(extraKeys).size !== extraKeys.length
    ) {
      setError(t("setup.invalidExtraFields"));
      return;
    }

    const idTypeCodes = rule.id_types.map((idType) => idType.code.trim());
    if (
      rule.id_types.some(
        (idType) =>
          !ID_TYPE_CODE_REGEX.test(idType.code.trim()) || !idType.label.trim(),
      ) ||
      new Set(idTypeCodes).size !== idTypeCodes.length
    ) {
      setError(t("setup.invalidIdCode"));
      return;
    }

    for (const idType of rule.id_types) {
      const pattern = idType.pattern?.trim() ?? "";
      if (pattern && !isPortablePersonalIdPattern(pattern)) {
        setError(t("setup.invalidIdPattern"));
        return;
      }
      if (pattern && !isValidPersonalIdPattern(pattern)) {
        setError(t("setup.invalidIdPattern"));
        return;
      }
      if (
        pattern &&
        isPersonalIdExampleValid(pattern, idType.example ?? "") === false
      ) {
        setError(t("setup.invalidIdExample"));
        return;
      }
    }

    if (rule.requires_personal_id && rule.id_types.length === 0) {
      setError(t("setup.idTypeRequired"));
      return;
    }

    setError(null);
    onRequestSave(code, {
      ...rule,
      number_pattern: rule.number_pattern?.trim() || null,
      extra_fields: rule.extra_fields.map((field) => ({
        ...field,
        key: field.key.trim(),
        label: field.label.trim(),
      })),
      id_types: rule.id_types.map((idType) => ({
        ...idType,
        code: idType.code.trim(),
        label: idType.label.trim(),
        pattern: idType.pattern?.trim() || null,
        example: idType.example?.trim() || null,
      })),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-[#e1ebe6] bg-[#f8fbf9] p-5"
    >
      <h3 className="font-semibold">{t("setup.editorTitle")}</h3>
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {!initial ? (
          <div className="text-sm md:col-span-2">
            <span className="block font-semibold text-[#31594d]">
              {t("setup.countrySelectLabel")}
            </span>
            <SearchableSelectField
              value={iso2}
              options={countryOptions}
              placeholder={t("setup.countrySelectPlaceholder")}
              ariaLabel={t("setup.countrySelectLabel")}
              descriptionId="country-catalog-help"
              onChange={(selectedIso2) => {
                const normalized = selectedIso2.trim().toUpperCase();
                setIso2(normalized);
                const resolvedName = countryNameByCode.get(normalized);
                setRule((current) => ({
                  ...current,
                  country_name: normalized ? resolvedName ?? current.country_name : "",
                }));
              }}
            />
            <span id="country-catalog-help" className="mt-1 block text-xs text-[#52736a]">
              {t("setup.help.countrySelect")}
            </span>
          </div>
        ) : null}
        <label className="text-sm font-semibold text-[#31594d]">
          {t("setup.iso2Label")}
          <span className="text-red-700" aria-hidden="true"> *</span>
          <input
            required
            maxLength={2}
            disabled={Boolean(initial)}
            placeholder={t("setup.iso2Placeholder")}
            aria-describedby="country-iso2-help"
            value={iso2}
            onChange={(event) => setIso2(event.target.value.toUpperCase())}
            className={fieldClassName}
          />
          <span id="country-iso2-help" className="mt-1 block text-xs font-normal text-[#52736a]">
            {t("setup.help.iso2")}
          </span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("setup.countryNameLabel")}
          <span className="text-red-700" aria-hidden="true"> *</span>
          <input
            required
            placeholder={t("setup.placeholders.countryName")}
            aria-describedby="country-name-help"
            value={rule.country_name}
            onChange={(event) =>
              setRule((current) => ({
                ...current,
                country_name: event.target.value,
              }))
            }
            className={fieldClassName}
          />
          <span id="country-name-help" className="mt-1 block text-xs font-normal text-[#52736a]">
            {t("setup.help.countryName")}
          </span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("setup.authorityLabel")}
          <span className="text-red-700" aria-hidden="true"> *</span>
          <input
            required
            placeholder={t("setup.placeholders.authority")}
            aria-describedby="country-authority-help"
            value={rule.authority_label}
            onChange={(event) =>
              setRule((current) => ({
                ...current,
                authority_label: event.target.value,
              }))
            }
            className={fieldClassName}
          />
          <span id="country-authority-help" className="mt-1 block text-xs font-normal text-[#52736a]">
            {t("setup.help.authority")}
          </span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("setup.numberLabel")}
          <span className="text-red-700" aria-hidden="true"> *</span>
          <input
            required
            placeholder={t("setup.placeholders.number")}
            aria-describedby="country-number-help"
            value={rule.number_label}
            onChange={(event) =>
              setRule((current) => ({
                ...current,
                number_label: event.target.value,
              }))
            }
            className={fieldClassName}
          />
          <span id="country-number-help" className="mt-1 block text-xs font-normal text-[#52736a]">
            {t("setup.help.number")}
          </span>
        </label>
        <label className="text-sm font-semibold text-[#31594d] md:col-span-2">
          {t("setup.numberPatternLabel")}
          <input
            placeholder={t("setup.placeholders.numberPattern")}
            aria-describedby="country-number-pattern-help"
            value={rule.number_pattern ?? ""}
            onChange={(event) =>
              setRule((current) => ({
                ...current,
                number_pattern: event.target.value,
              }))
            }
            className={fieldClassName}
          />
          <span id="country-number-pattern-help" className="mt-1 block text-xs font-normal text-[#52736a]">
            {t("setup.help.numberPattern")}
          </span>
        </label>
      </div>

      <CountryRuleFlags
        value={{
          active: rule.active,
          requires_expiry: rule.requires_expiry,
          requires_license_document: rule.requires_license_document,
          requires_identity_document: rule.requires_identity_document,
          requires_personal_id: rule.requires_personal_id,
        }}
        onChange={(flags) =>
          setRule((current) => ({ ...current, ...flags }))
        }
      />

      <CountryExtraFieldsEditor
        fields={rule.extra_fields}
        onChange={(extra_fields) =>
          setRule((current) => ({ ...current, extra_fields }))
        }
      />
      <CountryIdTypesEditor
        idTypes={rule.id_types}
        onChange={(id_types) => setRule((current) => ({ ...current, id_types }))}
      />

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
        >
          {t("common.cancel")}
        </button>
        <button
          type="submit"
          className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546]"
        >
          {t("common.save")}
        </button>
      </div>
    </form>
  );
}
