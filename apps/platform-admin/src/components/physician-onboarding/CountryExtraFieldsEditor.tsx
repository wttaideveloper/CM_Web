"use client";

import { useTranslation } from "react-i18next";
import {
  EXTRA_FIELD_KEY_REGEX,
  type CountryRuleInput,
} from "@ihp/physician-onboarding/types";

interface CountryExtraFieldsEditorProps {
  fields: CountryRuleInput["extra_fields"];
  onChange: (fields: CountryRuleInput["extra_fields"]) => void;
}

/** Edits country-specific supplemental applicant fields. */
export function CountryExtraFieldsEditor({
  fields,
  onChange,
}: CountryExtraFieldsEditorProps) {
  const { t } = useTranslation("physicianOnboarding");
  const fieldClassName =
    "mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] outline-none placeholder:text-[#52736a] focus:border-[#1f6a58] focus:ring-2 focus:ring-[#bce8d1]";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-sm font-medium">{t("setup.extraFieldsTitle")}</span>
          <p className="text-xs text-[#52736a]">{t("setup.help.extraFields")}</p>
        </div>
        <div className="space-y-1 text-right">
          <button
            type="button"
            onClick={() =>
              onChange([...fields, { key: "", label: "", required: false }])
            }
            className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
          >
            + {t("setup.addExtraField")}
          </button>
          <p className="text-[11px] text-[#52736a]">
            {t("setup.help.extraFieldAdd")}
          </p>
        </div>
      </div>
      {fields.map((field, index) => (
        <div
          key={index}
          className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]"
        >
          <label className="text-xs font-semibold text-[#31594d]">
            {t("setup.extraKey")}
            <span className="text-red-700" aria-hidden="true"> *</span>
            <input
              required
              placeholder={t("setup.placeholders.extraKey")}
              aria-invalid={
                Boolean(field.key) &&
                !EXTRA_FIELD_KEY_REGEX.test(field.key.trim())
              }
              aria-describedby={`country-extra-key-help-${index}`}
              value={field.key}
              onChange={(event) =>
                onChange(
                  fields.map((item, itemIndex) =>
                    itemIndex === index
                      ? { ...item, key: event.target.value }
                      : item,
                  ),
                )
              }
              className={fieldClassName}
            />
            <span
              id={`country-extra-key-help-${index}`}
              className="mt-1 block text-[11px] font-normal text-[#52736a]"
            >
              {t("setup.help.extraFieldKey")}
            </span>
            {field.key && !EXTRA_FIELD_KEY_REGEX.test(field.key.trim()) ? (
              <span role="alert" className="mt-1 block text-[11px] font-normal text-red-700">
                {t("setup.invalidExtraFieldKey")}
              </span>
            ) : null}
          </label>
          <label className="text-xs font-semibold text-[#31594d]">
            {t("setup.extraLabel")}
            <span className="text-red-700" aria-hidden="true"> *</span>
            <input
              required
              placeholder={t("setup.placeholders.extraLabel")}
              value={field.label}
              onChange={(event) =>
                onChange(
                  fields.map((item, itemIndex) =>
                    itemIndex === index
                      ? { ...item, label: event.target.value }
                      : item,
                  ),
                )
              }
              className={fieldClassName}
            />
          </label>
          <div className="space-y-0.5 text-xs">
            <label className="flex items-center gap-1.5 font-medium text-[#06201c]">
              <input
                type="checkbox"
                checked={field.required}
                onChange={(event) =>
                  onChange(
                    fields.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, required: event.target.checked }
                        : item,
                    ),
                  )
                }
              />
              {t("common.required")}
            </label>
            <p className="text-[11px] text-[#52736a]">
              {t("setup.help.extraFieldRequired")}
            </p>
          </div>
          <div className="space-y-0.5 text-right">
            <button
              type="button"
              onClick={() =>
                onChange(fields.filter((_, itemIndex) => itemIndex !== index))
              }
              className="rounded-xl border border-[#b42318] bg-white px-3 py-1.5 text-xs font-semibold text-[#b42318] transition hover:bg-[#fff1f0]"
            >
              {t("common.remove")}
            </button>
            <p className="text-[11px] text-[#52736a]">
              {t("setup.help.extraFieldRemove")}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
