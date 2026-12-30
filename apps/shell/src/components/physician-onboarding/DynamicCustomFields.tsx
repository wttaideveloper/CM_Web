"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { evaluateFormFieldVisibility } from "@ihp/physician-onboarding/form";
import type {
  CustomValue,
  FormConfigurationField,
  FormConfigurationVersion,
} from "@ihp/physician-onboarding/types";
import type { CustomFieldUpload } from "./IndividualProviderFields.types";

interface Props {
  configuration: FormConfigurationVersion | null;
  customValues: Record<string, CustomValue["value"]>;
  locked: boolean;
  uploadingFieldId: string | null;
  onChange: (stableKey: string, value: CustomValue["value"]) => void;
  onUpload: CustomFieldUpload;
  onCoreChange?: (coreKey: string, value: CustomValue["value"]) => void;
  serverErrors?: Array<{ field: string; message: string }>;
  includeSectionKeys?: readonly string[];
  excludeSectionKeys?: readonly string[];
  inlineOnly?: boolean;
}

function matchesSectionKeys(
  section: { stable_key?: string; label?: string; title?: string },
  keys: readonly string[],
): boolean {
  const normalizedKey = (section.stable_key ?? "").trim().toLowerCase();
  const normalizedLabel = (section.label ?? section.title ?? "").trim().toLowerCase();
  return keys.some((k) => {
    const target = k.toLowerCase();
    return (
      normalizedKey === target ||
      normalizedLabel === target ||
      (target === "practice_profession" && normalizedLabel === "practice & profession") ||
      (target === "professional_profile" && normalizedLabel === "professional profile")
    );
  });
}

const inputClass =
  "w-full rounded-xl border border-[#e1ebe6] bg-white px-3 py-2 text-sm text-[#06201c] disabled:bg-[#f4f8f6]";

const LEGACY_CORE_KEYS = new Set([
  "profession",
  "country",
  "full_name",
  "email",
  "phone",
  "specialty",
  "qualification",
  "linkedin_url",
  "years_experience",
  "bio",
  "registration_authority",
  "registration_number",
  "registration_issued_on",
  "registration_expires_on",
  "license_document_id",
  "identity_document_id",
  "personal_id_type",
  "personal_id_number",
  "personal_id_expires_on",
  "personal_id_document_id",
  "certification_name",
  "issuing_organization",
  "certification_issued_on",
  "certification_expires_on",
  "certificate_document_id",
]);

export function DynamicCustomFields({
  configuration,
  customValues,
  locked,
  uploadingFieldId,
  onChange,
  onUpload,
  onCoreChange,
  serverErrors = [],
  includeSectionKeys,
  excludeSectionKeys,
  inlineOnly = false,
}: Props) {
  const { t } = useTranslation("physicianOnboarding");
  const sections = Array.isArray(configuration?.sections)
    ? [...configuration.sections]
        .filter((section) => {
          if (includeSectionKeys?.length && !matchesSectionKeys(section, includeSectionKeys)) {
            return false;
          }
          if (excludeSectionKeys?.length && matchesSectionKeys(section, excludeSectionKeys)) {
            return false;
          }
          return true;
        })
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    : [];

  if (!configuration || sections.length === 0) return null;

  const renderSectionFields = (visibleFields: FormConfigurationField[]) =>
    visibleFields.map((field) => (
      <DynamicField
        key={field.id}
        field={field}
        value={customValues[field.stable_key]}
        locked={locked}
        uploading={uploadingFieldId === field.id}
        onChange={(stableKey, value) => {
          if (field.source === "core" && field.core_key && onCoreChange) {
            onCoreChange(field.core_key, value);
          } else {
            onChange(stableKey, value);
          }
        }}
        onUpload={onUpload}
        serverError={
          serverErrors.find(
            (error) => error.field === `custom.${field.stable_key}`,
          )?.message
        }
        t={t}
      />
    ));

  if (inlineOnly) {
    const inlineFields = sections.flatMap((section) => {
      const fields = Array.isArray(section.fields)
        ? [...section.fields]
            .filter(
              (field) =>
                field.source === "custom" ||
                (field.source === "core" &&
                  Boolean(field.core_key) &&
                  !LEGACY_CORE_KEYS.has(field.core_key!)),
            )
            .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        : [];
      return fields.filter((field) => evaluateFormFieldVisibility(field, customValues));
    });
    if (inlineFields.length === 0) return null;
    return <>{renderSectionFields(inlineFields)}</>;
  }

  return (
    <div className="space-y-6">
      {sections.map((section) => {
        const fields = Array.isArray(section.fields)
          ? [...section.fields]
              .filter(
                (field) =>
                  field.source === "custom" ||
                  (field.source === "core" &&
                    Boolean(field.core_key) &&
                    !LEGACY_CORE_KEYS.has(field.core_key!)),
              )
              .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
          : [];
        const visibleFields = fields.filter((field) =>
          evaluateFormFieldVisibility(field, customValues),
        );
        if (visibleFields.length === 0) return null;
        return (
          <section
            key={section.stable_key}
            className="grid gap-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6 md:grid-cols-2"
          >
            <h2 className="font-semibold md:col-span-2">{section.label}</h2>
            {renderSectionFields(visibleFields)}
          </section>
        );
      })}
    </div>
  );
}

interface DynamicFieldProps {
  field: FormConfigurationField;
  value: CustomValue["value"] | undefined;
  locked: boolean;
  uploading: boolean;
  onChange: (stableKey: string, value: CustomValue["value"]) => void;
  onUpload: CustomFieldUpload;
  serverError?: string;
  t: (key: string, options?: Record<string, unknown>) => string;
}

function DynamicField({
  field,
  value,
  locked,
  uploading,
  onChange,
  onUpload,
  serverError,
  t,
}: DynamicFieldProps) {
  const required = Boolean(
    field.required || field.validation?.required,
  );
  const isFieldDisabled = locked || Boolean(field.read_only);
  const label = (
    <>
      {field.label || field.stable_key}
      {required ? <span aria-hidden="true"> *</span> : null}
    </>
  );
  const help =
    field.help_text ||
    field.composite_config?.frontend_settings?.tooltip ||
    null;
  const stringValue = typeof value === "string" ? value : "";
  const numberValue = typeof value === "number" ? value : "";
  const arrayValue = Array.isArray(value) ? value : [];
  const upload = field.composite_config?.frontend_settings?.upload;
  const renderer = field.renderer;

  const commonProps = {
    required,
    disabled: isFieldDisabled,
    placeholder: field.placeholder ?? undefined,
  };

  let control: ReactNode;
  if (renderer === "dropdown" || renderer === "select") {
    control = (
      <select
        {...commonProps}
        value={stringValue}
        onChange={(event) => onChange(field.stable_key, event.target.value)}
        className={inputClass}
      >
        <option value="" />
        {(field.options ?? []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  } else if (renderer === "radio") {
    control = (
      <div className="space-y-2">
        {(field.options ?? []).map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={field.stable_key}
              value={option.value}
              checked={stringValue === option.value}
              disabled={isFieldDisabled}
              onChange={() => onChange(field.stable_key, option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    );
  } else if (renderer === "checkbox") {
    control = (field.options ?? []).length > 0 ? (
      <div className="space-y-2">
        {(field.options ?? []).map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={arrayValue.includes(option.value)}
              disabled={isFieldDisabled}
              onChange={(event) => {
                const next = event.target.checked
                  ? [...arrayValue, option.value]
                  : arrayValue.filter((item) => item !== option.value);
                onChange(field.stable_key, next);
              }}
            />
            {option.label}
          </label>
        ))}
      </div>
    ) : (
      <input
        type="checkbox"
        checked={value === true}
        disabled={isFieldDisabled}
        onChange={(event) =>
          onChange(field.stable_key, event.target.checked)
        }
      />
    );
  } else if (renderer === "multiselect") {
    control = (
      <select
        {...commonProps}
        multiple
        value={arrayValue}
        onChange={(event) =>
          onChange(
            field.stable_key,
            Array.from(event.target.selectedOptions).map((option) => option.value),
          )
        }
        className={inputClass}
      >
        {(field.options ?? []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  } else if (
    renderer === "textarea" ||
    renderer === "rich_text"
  ) {
    control = (
      <textarea
        {...commonProps}
        rows={3}
        minLength={field.validation?.min_length ?? undefined}
        maxLength={field.validation?.max_length ?? undefined}
        value={stringValue}
        onChange={(event) => onChange(field.stable_key, event.target.value)}
        className={inputClass}
      />
    );
  } else if (renderer === "number") {
    control = (
      <input
        {...commonProps}
        type="number"
        min={field.validation?.min ?? undefined}
        max={field.validation?.max ?? undefined}
        value={numberValue}
        onChange={(event) =>
          onChange(
            field.stable_key,
            event.target.value === "" ? null : Number(event.target.value),
          )
        }
        className={inputClass}
      />
    );
  } else if (renderer === "date" || renderer === "time") {
    control = (
      <input
        {...commonProps}
        type={renderer}
        value={stringValue}
        onChange={(event) => onChange(field.stable_key, event.target.value)}
        className={inputClass}
      />
    );
  } else if (renderer === "url") {
    control = (
      <input
        {...commonProps}
        type="url"
        pattern={field.validation?.pattern ?? undefined}
        value={stringValue}
        onChange={(event) => onChange(field.stable_key, event.target.value)}
        className={inputClass}
      />
    );
  } else if (renderer === "tags") {
    control = (
      <input
        {...commonProps}
        type="text"
        value={arrayValue.join(", ")}
        onChange={(event) =>
          onChange(
            field.stable_key,
            event.target.value
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
          )
        }
        className={inputClass}
      />
    );
  } else if (
    renderer === "image" ||
    renderer === "media_upload" ||
    renderer === "file" ||
    renderer === "file_upload" ||
    renderer === "video"
  ) {
    const mimeTypes = upload?.allowed_mime_types?.join(",") ?? undefined;
    control = (
      <div className="space-y-2">
        <input
          type="file"
          required={required && arrayValue.length === 0}
          disabled={isFieldDisabled || uploading}
          multiple={Boolean(
            (upload?.max_files ?? field.validation?.max ?? 1) > 1,
          )}
          accept={mimeTypes}
          onChange={(event) => {
            const files = event.target.files
              ? Array.from(event.target.files)
              : [];
            event.target.value = "";
            if (files.length > 0) onUpload(field, files);
          }}
          className={inputClass}
        />
        <p className="text-xs text-[#52736a]">
          {uploading
            ? t("applicant.uploading")
            : t("applicant.dynamicUploadHint", {
                max: upload?.max_file_size_mb ?? 10,
              })}
        </p>
      </div>
    );
  } else {
    control = (
      <input
        {...commonProps}
        type="text"
        pattern={field.validation?.pattern ?? undefined}
        minLength={field.validation?.min_length ?? undefined}
        maxLength={field.validation?.max_length ?? undefined}
        value={stringValue}
        onChange={(event) => onChange(field.stable_key, event.target.value)}
        className={inputClass}
      />
    );
  }

  return (
    <label className="text-xs font-medium text-[#52736a]">
      {label}
      <div className="mt-1 font-normal">{control}</div>
      {help ? (
        <span className="mt-1 block text-xs font-normal text-[#52736a]">
          {help}
        </span>
      ) : null}
      {serverError ? (
        <span role="alert" className="mt-1 block text-xs font-normal text-red-700">
          {serverError}
        </span>
      ) : null}
    </label>
  );
}
