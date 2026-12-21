"use client";

import { useTranslation } from "react-i18next";
import type { CountryRuleInput } from "@ihp/physician-onboarding/types";
import { PersonalIdPatternEditor } from "./PersonalIdPatternEditor";

interface CountryIdTypesEditorProps {
  idTypes: CountryRuleInput["id_types"];
  onChange: (idTypes: CountryRuleInput["id_types"]) => void;
}

/** Edits country-specific identity-document formats and validation hints. */
export function CountryIdTypesEditor({
  idTypes,
  onChange,
}: CountryIdTypesEditorProps) {
  const { t } = useTranslation("physicianOnboarding");
  const fieldClassName =
    "mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] outline-none placeholder:text-[#52736a] focus:border-[#1f6a58] focus:ring-2 focus:ring-[#bce8d1]";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-sm font-medium">{t("setup.idTypesTitle")}</span>
          <p className="text-xs text-[#52736a]">{t("setup.help.idTypes")}</p>
        </div>
        <div className="space-y-1 text-right">
          <button
            type="button"
            onClick={() =>
              onChange([
                ...idTypes,
                {
                  code: "",
                  label: "",
                  pattern: "",
                  example: "",
                  requires_expiry: false,
                  document_required: true,
                },
              ])
            }
            className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
          >
            + {t("setup.addIdType")}
          </button>
          <p className="text-[11px] text-[#52736a]">
            {t("setup.help.idTypeAdd")}
          </p>
        </div>
      </div>
      {idTypes.map((idType, index) => (
        <div
          key={index}
          className="grid gap-2 rounded-xl border bg-white p-3 sm:grid-cols-2"
        >
          <label className="text-xs font-semibold text-[#31594d]">
            {t("setup.idCode")}
            <span className="text-red-700" aria-hidden="true"> *</span>
            <input
              required
              placeholder={t("setup.placeholders.idCode")}
              value={idType.code}
              onChange={(event) =>
                onChange(
                  idTypes.map((item, itemIndex) =>
                    itemIndex === index
                      ? { ...item, code: event.target.value.toLowerCase() }
                      : item,
                  ),
                )
              }
              className={fieldClassName}
            />
          </label>
          <label className="text-xs font-semibold text-[#31594d]">
            {t("setup.idLabel")}
            <span className="text-red-700" aria-hidden="true"> *</span>
            <input
              required
              placeholder={t("setup.placeholders.idLabel")}
              value={idType.label}
              onChange={(event) =>
                onChange(
                  idTypes.map((item, itemIndex) =>
                    itemIndex === index
                      ? { ...item, label: event.target.value }
                      : item,
                  ),
                )
              }
              className={fieldClassName}
            />
          </label>
          <PersonalIdPatternEditor
            pattern={idType.pattern}
            example={idType.example}
            onPatternChange={(pattern) =>
              onChange(
                idTypes.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, pattern } : item,
                ),
              )
            }
            onExampleChange={(example) =>
              onChange(
                idTypes.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, example } : item,
                ),
              )
            }
          />
          <div className="space-y-0.5 text-xs">
            <label className="flex items-center gap-1.5 font-medium text-[#06201c]">
              <input
                type="checkbox"
                checked={idType.requires_expiry}
                onChange={(event) =>
                  onChange(
                    idTypes.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, requires_expiry: event.target.checked }
                        : item,
                    ),
                  )
                }
              />
              {t("setup.requiresExpiry")}
            </label>
            <p className="pl-5 text-[11px] text-[#52736a]">
              {t("setup.help.idTypeRequiresExpiry")}
            </p>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <label className="flex items-center gap-1.5 font-medium text-[#06201c]">
                <input
                  type="checkbox"
                  checked={idType.document_required}
                  onChange={(event) =>
                    onChange(
                      idTypes.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, document_required: event.target.checked }
                          : item,
                      ),
                    )
                  }
                />
                {t("setup.idDocRequired")}
              </label>
              <p className="pl-5 text-[11px] text-[#52736a]">
                {t("setup.help.idTypeDocRequired")}
              </p>
            </div>
            <div className="space-y-0.5 text-right">
              <button
                type="button"
                onClick={() =>
                  onChange(idTypes.filter((_, itemIndex) => itemIndex !== index))
                }
                className="rounded-xl border border-[#b42318] bg-white px-3 py-1.5 text-xs font-semibold text-[#b42318] transition hover:bg-[#fff1f0]"
              >
                {t("common.remove")}
              </button>
              <p className="text-[11px] text-[#52736a]">
                {t("setup.help.idTypeRemove")}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
