"use client";

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import EventApprovalConfiguredSections from "./EventApprovalConfiguredSections";
import EventApprovalDialog from "./EventApprovalDialog";
import { EnterpriseDisplayName, TenantDisplayName } from "./EventOwnershipNames";
import { formatAuditDateTime } from "./audit-date-formatters";
import {
  useHistoricalEventFormConfigurationVersion,
  type EventApprovalDecision,
} from "./event-approval.service";
import type { EventApprovalReview } from "./event-approval-review.types";

type DisplayRow = { label: string; value: React.ReactNode };

function hasText(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function enumLabel(value: string | null | undefined): string {
  return hasText(value)
    ? value.replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase())
    : "Not provided";
}

function DetailGrid({ rows }: { rows: DisplayRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label}>
          <dt className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">{row.label}</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words font-medium text-[#284940]">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReviewSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-[#e1ebe6] pt-6 first:border-t-0 first:pt-0">
      <h3 className="text-lg font-bold text-[#06201c]">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ServiceApprovalGroup({
  title,
  service,
}: {
  title: string;
  service: EventApprovalReview["meals"] | EventApprovalReview["accommodation"];
}) {
  const options = service?.options ?? [];
  const summary = service?.enabled === false
    ? "Disabled"
    : options.length
      ? `${options.length} option${options.length === 1 ? "" : "s"}`
      : "Not configured";
  return (
    <section className="mt-4">
      <h4 className="font-bold text-[#06201c]">{title}: {summary}</h4>
      {options.length ? (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {options.map((option, index) => (
            <article key={option.id ?? `${option.name}-${index}`} className="rounded-xl bg-[#f4faf7] p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-bold text-[#06201c]">{option.name}</p>
                <span>{option.active === false ? "Inactive" : "Active"}</span>
              </div>
              {option.description ? <p className="mt-1">{option.description}</p> : null}
              {option.date ? <p className="mt-1">Date: {option.date}</p> : null}
              <p className="mt-1">Price: {option.price || "Not configured"} {option.currency || ""} · Capacity: {option.capacity || "Not configured"}</p>
              <p className="mt-1 text-xs">Available to buy from: {option.purchase_start_at || "Not configured"} · Available to buy until: {option.purchase_end_at || "Not configured"}</p>
              <p className="text-xs">Service starts: {option.service_start_at || "Not configured"} · Service ends: {option.service_end_at || "Not configured"}</p>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** Renders the historical, configured Event form followed by Super Admin-only metadata. */
export default function EventApprovalReview({
  event,
  approvalPending,
  approvalError,
  onDecision,
}: {
  event: EventApprovalReview;
  approvalPending: boolean;
  approvalError: string | null;
  onDecision: (action: EventApprovalDecision, reason?: string) => void;
}) {
  const { t } = useTranslation("platformConfiguration");
  const [decision, setDecision] = useState<EventApprovalDecision | null>(null);
  const historicalVersion = useHistoricalEventFormConfigurationVersion(
    event.form_configuration_id,
    event.form_configuration_version_id,
  );
  const approveButtonRef = useRef<HTMLButtonElement>(null);
  const closeConfirmation = () => {
    setDecision(null);
    window.setTimeout(() => approveButtonRef.current?.focus(), 0);
  };

  return (
    <div className="mt-5 space-y-6 text-sm text-[#52736a]">
      {historicalVersion.data ? (
        <EventApprovalConfiguredSections event={event} version={historicalVersion.data} />
      ) : historicalVersion.isLoading ? (
        <p role="status" className="rounded-xl bg-[#f4faf7] p-4">
          {t("eventDetails.fieldDisplay.loadingForm")}
        </p>
      ) : historicalVersion.isError ? (
        <div role="alert" className="rounded-xl border border-[#f2c7c2] bg-[#fff7f5] p-4">
          <p>{t("eventDetails.fieldDisplay.formLoadError")}</p>
          <button
            type="button"
            onClick={() => void historicalVersion.refetch()}
            className="mt-2 font-semibold text-[#1f6a58] underline"
          >
            {t("eventDetails.fieldDisplay.retry")}
          </button>
        </div>
      ) : (
        <p role="alert" className="rounded-xl border border-[#f2c7c2] bg-[#fff7f5] p-4">
          {t("eventDetails.fieldDisplay.formUnavailable")}
        </p>
      )}

      <ReviewSection title={t("eventDetails.fieldDisplay.adminDetails")}>
        <DetailGrid rows={[
          { label: "Enterprise", value: <EnterpriseDisplayName enterpriseId={event.enterprise_id} eventEnterpriseName={event.enterprise_name} /> },
          { label: "Tenant", value: <TenantDisplayName tenantId={event.tenant_id} /> },
          { label: "Current status", value: enumLabel(event.status) },
          ...(event.lifecycle_state ? [{ label: "Lifecycle", value: enumLabel(event.lifecycle_state) }] : []),
          ...(hasText(event.created_at) ? [{ label: "Created", value: formatAuditDateTime(event.created_at) }] : []),
          ...(hasText(event.updated_at) ? [{ label: "Last updated", value: formatAuditDateTime(event.updated_at) }] : []),
        ]} />
        {event.modules && Object.keys(event.modules).length ? (
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {Object.entries(event.modules).map(([key, enabled]) => (
              <div key={key}>
                <dt className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">
                  {key.replace(/_/g, " ").replace(/\b\w/g, (character) => character.toUpperCase())}
                </dt>
                <dd className="mt-1 font-medium text-[#284940]">{enabled ? "Enabled" : "Disabled"}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {event.meals || event.accommodation ? (
          <div className="mt-4">
            {event.meals ? <ServiceApprovalGroup title="Meals" service={event.meals} /> : null}
            {event.accommodation ? <ServiceApprovalGroup title="Accommodation" service={event.accommodation} /> : null}
          </div>
        ) : null}
      </ReviewSection>

      {event.status === "pending_approval" ? (
        <section className="rounded-2xl border border-[#cde5db] bg-[#f4faf7] p-5">
          <h3 className="text-lg font-bold text-[#06201c]">Review this Event</h3>
          <p className="mt-2">Approve it, request a revision, or reject it using the backend approval workflow.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              ref={approveButtonRef}
              type="button"
              onClick={() => setDecision("approve")}
              disabled={approvalPending}
              className="h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              Approve Event
            </button>
            <button
              type="button"
              onClick={() => setDecision("request_changes")}
              disabled={approvalPending}
              className="h-11 rounded-full border border-[#b7791f] px-5 text-sm font-bold text-[#8a5a00] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Request Changes
            </button>
            <button
              type="button"
              onClick={() => setDecision("reject")}
              disabled={approvalPending}
              className="h-11 rounded-full border border-[#b42318] px-5 text-sm font-bold text-[#b42318] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Reject Event
            </button>
          </div>
        </section>
      ) : null}
      <EventApprovalDialog
        action={decision}
        eventTitle={event.title}
        pending={approvalPending}
        error={approvalError}
        onCancel={closeConfirmation}
        onConfirm={(reason) => {
          if (decision) onDecision(decision, reason);
        }}
      />
    </div>
  );
}
