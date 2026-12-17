"use client";

import { SafeRichText } from "@ihp/enterprise-dashboard";
import { useTranslation } from "react-i18next";
import EventApprovalCustomFieldValue from "./EventApprovalCustomFieldValue";
import { getApprovalConfiguredSections } from "./event-approval-configured-fields";
import type {
  EventApprovalReview,
  HistoricalEventFormConfigurationVersion,
} from "./event-approval-review.types";

/** Renders the saved Event form sections and fields in their configured order. */
export default function EventApprovalConfiguredSections({
  event,
  version,
}: {
  event: EventApprovalReview;
  version: HistoricalEventFormConfigurationVersion;
}) {
  const { t } = useTranslation("platformConfiguration");
  const sections = getApprovalConfiguredSections(version, event);

  return (
    <div className="space-y-6">
      {sections.map((section, index) => (
        <section
          key={section.id}
          aria-labelledby={`approval-form-section-${section.id}`}
          className="border-t border-[#e1ebe6] pt-6 first:border-t-0 first:pt-0"
        >
          <h3
            id={`approval-form-section-${section.id}`}
            className="text-lg font-bold text-[#06201c]"
          >
            {section.label || t("eventDetails.fieldDisplay.sectionFallback", { number: index + 1 })}
          </h3>
          {section.description?.trim() ? (
            <p className="mt-1 whitespace-pre-wrap text-sm text-[#52736a]">{section.description}</p>
          ) : null}
          <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {section.fields.map((field) => {
              const label = field.label.trim() || field.stable_key || field.id;
              const isProtectedMeetingLink =
                /meeting_link/i.test(`${field.core_key ?? ""} ${field.stable_key ?? ""}`)
                && typeof field.value === "string"
                && field.value.trim().toLowerCase() === "protected";
              return (
                <div key={field.id} className="min-w-0">
                  <dt className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">
                    {label}
                  </dt>
                  <dd className="mt-1 min-w-0 whitespace-pre-wrap break-words font-medium text-[#284940]">
                    {isProtectedMeetingLink ? (
                      t("eventDetails.fieldDisplay.protectedMeetingLink")
                    ) : field.renderer === "rich_text" ? (
                      <SafeRichText
                        html={typeof field.value === "string" ? field.value : null}
                        className="prose prose-sm max-w-none break-words font-normal text-[#284940]"
                        fallback={t("eventDetails.fieldDisplay.notProvided")}
                      />
                    ) : (
                      <EventApprovalCustomFieldValue
                        label={label}
                        stableKey={field.stable_key}
                        renderer={field.renderer}
                        valueType={field.value_type}
                        options={field.options}
                        value={field.value}
                      />
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
