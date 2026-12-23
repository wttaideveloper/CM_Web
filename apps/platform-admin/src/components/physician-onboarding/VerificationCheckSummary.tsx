"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DateCell, StatusPill } from "@ihp/ui";
import { checkStatusToPillStatus } from "@ihp/physician-onboarding/service";
import type { VerificationCheckRecord } from "@ihp/physician-onboarding/types";

interface Props {
  title: string;
  record: VerificationCheckRecord | null;
  enabled: boolean;
  consented: boolean;
  running: boolean;
  runLabel: string;
  onRun: () => void;
}

function humanizeFieldKey(key: string): string {
  const spaced = key.replace(/[_-]+/g, " ").trim();
  if (!spaced) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function parseSafeExternalUrl(value: string): string | null {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatScalarText(
  value: unknown,
  yesLabel: string,
  noLabel: string,
  noneLabel: string,
): string | null {
  if (value === null || value === undefined) return noneLabel;
  if (typeof value === "boolean") return value ? yesLabel : noLabel;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : noneLabel;
  if (typeof value === "string") return value.trim() || noneLabel;
  return null;
}

function renderResultValue(
  value: unknown,
  yesLabel: string,
  noLabel: string,
  noneLabel: string,
): ReactNode {
  const scalar = formatScalarText(value, yesLabel, noLabel, noneLabel);
  if (scalar !== null) {
    const safeUrl = typeof value === "string" ? parseSafeExternalUrl(value) : null;
    if (safeUrl) {
      return (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#1f6a58] underline break-all"
        >
          {safeUrl}
        </a>
      );
    }
    return <span>{scalar}</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return <span>{noneLabel}</span>;
    return (
      <ul className="list-disc space-y-1 pl-4">
        {value.map((item, index) => (
          <li key={index}>
            {renderResultValue(item, yesLabel, noLabel, noneLabel)}
          </li>
        ))}
      </ul>
    );
  }

  if (isPlainRecord(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return <span>{noneLabel}</span>;
    const title = typeof value.title === "string" ? value.title.trim() : null;
    const label = typeof value.label === "string" ? value.label.trim() : null;
    const url = typeof value.url === "string" ? parseSafeExternalUrl(value.url) : null;
    if (url && entries.length <= 3) {
      return (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#1f6a58] underline break-all"
        >
          {title || label || url}
        </a>
      );
    }
    return (
      <dl className="space-y-1">
        {entries.map(([entryKey, entryValue]) => (
          <div key={entryKey} className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
            <dt className="font-medium text-[#06201c]">
              {humanizeFieldKey(entryKey)}:
            </dt>
            <dd className="text-[#52736a]">
              {renderResultValue(entryValue, yesLabel, noLabel, noneLabel)}
            </dd>
          </div>
        ))}
      </dl>
    );
  }

  return <span>{String(value)}</span>;
}

/** Displays one advisory check and provides its consent-gated run action. */
export function VerificationCheckSummary({
  title,
  record,
  enabled,
  consented,
  running,
  runLabel,
  onRun,
}: Props) {
  const { t } = useTranslation("physicianOnboarding");
  const confidence =
    record?.confidence !== null && record?.confidence !== undefined
      ? Number(record.confidence)
      : Number.NaN;
  const providerUnavailable = record?.status === "unavailable";

  return (
    <div className="space-y-2 rounded-xl border border-[#e1ebe6] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#06201c]">{title}</h3>
        <div className="flex items-center gap-2">
          <StatusPill
            status={record ? checkStatusToPillStatus(record.status) : "inactive"}
            label={
              running
                ? t("verification.running")
                : record
                  ? t(`verification.statuses.${record.status}`, {
                      defaultValue: record.status,
                    })
                  : !enabled
                    ? t("verification.disabledEnvironment")
                    : !consented
                      ? t("verification.consentMissing")
                      : t("verification.notRun")
            }
          />
          {enabled && consented && !providerUnavailable ? (
            <button
              type="button"
              disabled={running}
              onClick={onRun}
              className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
            >
              {running ? t("verification.running") : runLabel}
            </button>
          ) : null}
        </div>
      </div>

      {!enabled && (
        <p className="text-xs text-amber-700">
          {t("verification.disabledEnvironmentHint")}
        </p>
      )}
      {enabled && !consented && (
        <p className="text-xs text-amber-700">
          {t("verification.consentMissingHint")}
        </p>
      )}
      {record ? (
        <div className="space-y-1 text-xs text-[#52736a]">
          <div className="flex flex-wrap gap-3">
            {record.provider && (
              <span>
                {t("verification.provider")}: {record.provider}
              </span>
            )}
            {Number.isFinite(confidence) && (
              <span>
                {t("verification.confidence", {
                  percent: Math.round(confidence * 100),
                })}
              </span>
            )}
            {record.completed_at && (
              <span>
                {t("verification.completedAt")}: <DateCell value={record.completed_at} />
              </span>
            )}
          </div>
          {record.completed_at && (
            <p className="text-[11px] text-[#7f9d94]">
              {t("verification.sourceTimestampHint")}
            </p>
          )}
          {record.error && <p className="text-red-600">{record.error}</p>}
          {record.result != null && (
            <div className="rounded-lg bg-[#f8fbf9] p-3 text-xs text-[#06201c]">
              <p className="mb-1.5 font-semibold text-[#52736a]">
                {t("verification.resultTitle")}
              </p>
              {renderResultValue(
                record.result,
                t("common.yes"),
                t("common.no"),
                t("verification.noneFound"),
              )}
            </div>
          )}
        </div>
      ) : enabled && consented ? (
        <p className="text-xs text-[#52736a]">{t("verification.notRunYet")}</p>
      ) : null}
    </div>
  );
}
