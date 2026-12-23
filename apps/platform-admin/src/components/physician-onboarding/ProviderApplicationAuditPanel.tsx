"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DateCell } from "@ihp/ui";
import {
  physicianQueryKeys,
  platformAdminPhysicianService,
} from "@ihp/physician-onboarding/service";
import type {
  ProviderAuditEntry,
  ProviderAuditSource,
} from "@ihp/physician-onboarding/types";

const AUDIT_PAGE_SIZE = 25;

const AUDIT_DETAIL_KEYS = [
  "from_status",
  "to_status",
  "event_type",
  "channel",
  "attempt",
  "status",
  "payment_status",
  "document_kind",
  "amount",
  "currency",
] as const;

/** Displays the paginated, source-filterable audit endpoint for a provider application. */
export function ProviderApplicationAuditPanel({
  applicationId,
}: {
  applicationId: string;
}) {
  const { t } = useTranslation("physicianOnboarding");
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<ProviderAuditSource | "">("");
  const auditQuery = useQuery({
    queryKey: physicianQueryKeys.applicationAudit(
      applicationId,
      page,
      AUDIT_PAGE_SIZE,
      source || undefined,
    ),
    queryFn: () =>
      platformAdminPhysicianService.getApplicationAudit(
        applicationId,
        page,
        AUDIT_PAGE_SIZE,
        source || undefined,
      ),
  });
  const audit = auditQuery.data;
  const totalPages = Math.max(
    1,
    Math.ceil((audit?.total ?? 0) / AUDIT_PAGE_SIZE),
  );

  return (
    <section className="space-y-3 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{t("review.timelineTitle")}</h2>
          <p className="mt-1 text-xs text-[#52736a]">
            {t("review.auditVerificationNote")}
          </p>
        </div>
        <label className="text-xs font-medium text-[#52736a]">
          {t("review.auditSource")}
          <select
            value={source}
            onChange={(event) => {
              const value = event.target.value;
              setSource(
                value === "application" ||
                  value === "document" ||
                  value === "payment" ||
                  value === "notification"
                  ? value
                  : "",
              );
              setPage(1);
            }}
            className="ml-2 rounded-lg border border-[#d8e4df] bg-white px-2 py-1 text-sm text-[#06201c]"
          >
            <option value="">{t("review.auditSources.all")}</option>
            {(
              ["application", "document", "payment", "notification"] as const
            ).map((auditSource) => (
              <option key={auditSource} value={auditSource}>
                {t(`review.auditSources.${auditSource}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {auditQuery.isLoading ? (
        <div
          role="status"
          className="h-24 animate-pulse rounded-xl bg-[#f0f5f2]"
        />
      ) : auditQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <span>{t("review.auditUnavailable")}</span>
          <button
            type="button"
            onClick={() => void auditQuery.refetch()}
            className="rounded-lg border border-current px-3 py-1 font-semibold"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : audit?.items.length ? (
        <ol className="space-y-3 border-l-2 border-[#e1ebe6] pl-4 text-sm">
          {audit.items.map((entry, index) => (
            <AuditEntry key={`${entry.at}-${entry.source}-${index}`} entry={entry} />
          ))}
        </ol>
      ) : (
        <p className="text-sm text-[#52736a]">{t("review.timelineEmpty")}</p>
      )}

      {audit && audit.total > AUDIT_PAGE_SIZE ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf3f0] pt-3">
          <button
            type="button"
            disabled={page <= 1 || auditQuery.isFetching}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="rounded-lg border border-[#d8e4df] px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
          >
            {t("review.auditPrevious")}
          </button>
          <span className="text-xs text-[#52736a]">
            {t("review.auditPage", { page, pages: totalPages })}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || auditQuery.isFetching}
            onClick={() =>
              setPage((current) => Math.min(totalPages, current + 1))
            }
            className="rounded-lg border border-[#d8e4df] px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
          >
            {t("review.auditNext")}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function AuditEntry({ entry }: { entry: ProviderAuditEntry }) {
  const { t } = useTranslation("physicianOnboarding");
  const details = AUDIT_DETAIL_KEYS.flatMap((key) => {
    const value = entry.details[key];
    if (
      typeof value !== "string" &&
      typeof value !== "number" &&
      typeof value !== "boolean"
    ) {
      return [];
    }
    return [`${key.replace(/_/g, " ")}: ${String(value)}`];
  });

  return (
    <li className="space-y-1">
      <div className="font-medium">
        {entry.action.replace(/[_-]+/g, " ")}
        <span className="ml-2 rounded-full bg-[#f4f8f6] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#52736a]">
          {t(`review.auditSources.${entry.source}`)}
        </span>
      </div>
      <p className="text-xs text-[#52736a]">
        {entry.actor_id ? `Actor ${entry.actor_id}` : entry.actor_role ?? "—"}
      </p>
      {entry.reason ? (
        <p className="whitespace-pre-wrap text-[#52736a]">{entry.reason}</p>
      ) : null}
      {details.length > 0 ? (
        <p className="text-xs text-[#52736a]">{details.join(" · ")}</p>
      ) : null}
      <p className="text-xs text-[#52736a]">
        <DateCell value={entry.at} />
      </p>
    </li>
  );
}
