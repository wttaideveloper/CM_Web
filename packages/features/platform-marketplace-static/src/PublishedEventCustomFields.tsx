"use client";

import { useTranslation } from "react-i18next";
import {
  EventApprovalCustomFieldValue,
} from "@ihp/platform-configuration";
import type { ActiveEventFormConfiguration } from "@ihp/enterprise-events";

import type { PublishedEventDetails, PublishedEventCustomValue } from "./platform-events.service";

type Props = {
  event: PublishedEventDetails;
  configuration?: ActiveEventFormConfiguration | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
};

function isAdminOnlyField(field: {
  visibility?: string | null;
  composite_config?: { frontend_settings?: { content_visibility?: string } | null } | null;
}): boolean {
  return field.visibility === "admin_only"
    || field.visibility === "enterprise_admin_only"
    || field.visibility === "internal"
    || field.composite_config?.frontend_settings?.content_visibility === "admin_only";
}

function displayable(value: PublishedEventCustomValue["value"]): boolean {
  return value !== null && value !== "" && (!Array.isArray(value) || value.length > 0);
}

/** Renders only submitted custom values whose historical configuration is public. */
export default function PublishedEventCustomFields({
  event,
  configuration,
  loading,
  error,
  onRetry,
}: Props) {
  const { t } = useTranslation("platformConfiguration");
  const customValues = event.custom_values ?? [];
  if (!customValues.length) return null;

  const valuesByFieldId = new Map(customValues.map((item) => [item.field_id, item.value]));
  const fields = [...(configuration?.sections ?? [])]
    .sort((left, right) => left.position - right.position)
    .filter((section) => section.is_enabled && section.content_visibility !== "admin_only")
    .flatMap((section) =>
      [...section.fields]
        .sort((left, right) => left.position - right.position)
        .filter((field) => field.is_enabled && field.source !== "core" && !isAdminOnlyField(field))
        .map((field) => ({
          field,
          value: valuesByFieldId.has(field.id)
            ? valuesByFieldId.get(field.id)
            : field.stable_key
              ? valuesByFieldId.get(field.stable_key)
              : undefined,
        })),
    )
    .filter((entry) => entry.value !== undefined && displayable(entry.value))
    .sort((left, right) => left.field.position - right.field.position);

  if (fields.length) {
    return (
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-[#06201c]">
          {t("eventDetails.fieldDisplay.customFields")}
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {fields.map(({ field, value }) => (
            <div
              key={field.id}
              className="min-w-0 rounded-xl bg-[#f4faf7] p-4"
            >
              <dt className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">
                {field.label}
              </dt>
              <dd>
                <EventApprovalCustomFieldValue
                  label={field.label}
                  stableKey={field.stable_key}
                  renderer={field.renderer}
                  valueType={field.value_type}
                  options={field.options}
                  mediaProxyPath="/api/event-media"
                  value={value}
                />
              </dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  return (
    <div
      className="rounded-xl border border-[#e1ebe6] bg-white p-4 text-sm text-[#52736a]"
      role={error ? "alert" : loading ? "status" : undefined}
    >
      <p>
        {loading
          ? t("eventDetails.fieldDisplay.loadingCustomFields")
          : t("eventDetails.fieldDisplay.unavailableCustomFields")}
      </p>
      {error ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 font-semibold text-[#1f6a58] underline"
        >
          {t("eventDetails.fieldDisplay.retry")}
        </button>
      ) : null}
    </div>
  );
}
