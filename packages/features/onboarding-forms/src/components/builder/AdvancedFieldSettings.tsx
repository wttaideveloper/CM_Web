"use client";

import { useTranslation } from "react-i18next";

import type { FieldCompositeConfig, FieldValidation } from "../../types/onboarding-form.types";

export type AdvancedFieldDraft = {
  validation: FieldValidation;
  frontendSettings: NonNullable<FieldCompositeConfig["frontend_settings"]>;
};

const TEXT_VALIDATION_TYPES = new Set(["text", "rich_text", "textarea", "url", "email", "phone", "tags"]);
const UPLOAD_TYPES = new Set(["image", "media_upload", "file", "file_upload", "video"]);

/**
 * Renders field-type-appropriate validation, tooltip, and upload settings
 * with a clear 1-line helper description and placeholder on every input.
 */
export default function AdvancedFieldSettings({
  value,
  onChange,
  fieldType,
}: {
  value: AdvancedFieldDraft;
  onChange: (value: AdvancedFieldDraft) => void;
  fieldType?: string;
}) {
  const { t } = useTranslation("onboardingForms");
  const normalizedType = (fieldType ?? "text").toLowerCase();
  const isNumberType = normalizedType === "number";
  const isTextType = TEXT_VALIDATION_TYPES.has(normalizedType);
  const isUploadType = UPLOAD_TYPES.has(normalizedType);

  const validationFields: Array<{
    key: keyof FieldValidation;
    label: string;
    placeholder: string;
    help: string;
    type: "number" | "text";
  }> = [
    ...(isNumberType
      ? [
          {
            key: "min" as const,
            label: "minimum",
            placeholder: "e.g., 0",
            help: "Lowest numeric value an applicant can enter.",
            type: "number" as const,
          },
          {
            key: "max" as const,
            label: "maximum",
            placeholder: "e.g., 80",
            help: "Highest numeric value an applicant can enter.",
            type: "number" as const,
          },
        ]
      : []),
    ...(isTextType
      ? [
          {
            key: "min_length" as const,
            label: "minimumLength",
            placeholder: "e.g., 10",
            help: "Minimum characters required when the applicant fills this field.",
            type: "number" as const,
          },
          {
            key: "max_length" as const,
            label: "maximumLength",
            placeholder: "e.g., 500",
            help: "Maximum characters allowed for this response.",
            type: "number" as const,
          },
          {
            key: "pattern" as const,
            label: "pattern",
            placeholder: "e.g., ^[A-Z0-9-]+$",
            help: "Optional regex pattern the entered text must match.",
            type: "text" as const,
          },
        ]
      : []),
  ];
  const upload = value.frontendSettings.upload ?? {};

  function updateValidation(key: keyof FieldValidation, rawValue: string, type: "number" | "text") {
    const parsed = type === "number" ? Number(rawValue) : rawValue;
    onChange({
      ...value,
      validation: {
        ...value.validation,
        [key]: rawValue === "" || (type === "number" && !Number.isFinite(parsed)) ? undefined : parsed,
      },
    });
  }

  function updateUpload(
    key: "allowed_mime_types" | "max_file_size_mb" | "max_files",
    rawValue: string,
  ) {
    const currentUpload = value.frontendSettings.upload ?? {};
    const nextUpload =
      key === "allowed_mime_types"
        ? { ...currentUpload, [key]: rawValue.split(",").map((mime) => mime.trim()).filter(Boolean) }
        : { ...currentUpload, [key]: rawValue === "" ? undefined : Number(rawValue) };
    onChange({ ...value, frontendSettings: { ...value.frontendSettings, upload: nextUpload } });
  }

  return (
    <details className="rounded-xl border border-[#e1ebe6] p-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#29483f]">
        {t("fields.advancedSettings")}
      </summary>
      <div className="mt-3 space-y-3">
        {validationFields.map(({ key, label, placeholder, help, type }) => (
          <label key={key} className="block text-xs font-semibold text-[#52736a]">
            {t(`fields.${label}`)}
            <input
              type={type}
              value={value.validation[key] ?? ""}
              placeholder={placeholder}
              onChange={(event) => updateValidation(key, event.target.value, type)}
              className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] px-2.5 text-sm font-normal text-[#06201c] placeholder:text-[#8ca69e]"
            />
            <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">{help}</span>
          </label>
        ))}

        <label className="block text-xs font-semibold text-[#52736a]">
          {t("fields.tooltip")}
          <input
            value={value.frontendSettings.tooltip ?? ""}
            placeholder="e.g., Enter the name exactly as on your licence"
            onChange={(event) =>
              onChange({
                ...value,
                frontendSettings: { ...value.frontendSettings, tooltip: event.target.value || undefined },
              })
            }
            className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] px-2.5 text-sm font-normal text-[#06201c] placeholder:text-[#8ca69e]"
          />
          <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
            Short extra hint shown below the field to guide applicants.
          </span>
        </label>

        {isUploadType ? (
          <>
            <label className="block text-xs font-semibold text-[#52736a]">
              {t("fields.uploadMimeTypes")}
              <input
                value={upload.allowed_mime_types?.join(", ") ?? ""}
                placeholder="e.g., application/pdf, image/jpeg, image/png"
                onChange={(event) => updateUpload("allowed_mime_types", event.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] px-2.5 text-sm font-normal text-[#06201c] placeholder:text-[#8ca69e]"
              />
              <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
                Comma-separated MIME types applicants are allowed to upload.
              </span>
            </label>
            <label className="block text-xs font-semibold text-[#52736a]">
              {t("fields.uploadMaximumSize")}
              <input
                type="number"
                min="1"
                value={upload.max_file_size_mb ?? ""}
                placeholder="e.g., 10"
                onChange={(event) => updateUpload("max_file_size_mb", event.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] px-2.5 text-sm font-normal text-[#06201c] placeholder:text-[#8ca69e]"
              />
              <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
                Maximum file size in megabytes for each upload.
              </span>
            </label>
            <label className="block text-xs font-semibold text-[#52736a]">
              {t("fields.maximumFiles")}
              <input
                type="number"
                min="1"
                value={upload.max_files ?? ""}
                placeholder="e.g., 1"
                onChange={(event) => updateUpload("max_files", event.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] px-2.5 text-sm font-normal text-[#06201c] placeholder:text-[#8ca69e]"
              />
              <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
                Maximum number of files an applicant can attach here.
              </span>
            </label>
          </>
        ) : null}
      </div>
    </details>
  );
}
