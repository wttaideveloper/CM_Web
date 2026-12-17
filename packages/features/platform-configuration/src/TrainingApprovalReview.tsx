"use client";

import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { SafeRichText } from "@ihp/enterprise-dashboard";
import { formatTrainingDateTime, formatTrainingDateTimeValue, formatTrainingDateTimeWithTime, formatTrainingScheduleRange, safeBlogExternalUrl } from "@ihp/shared";
import TrainingApprovalDialog from "./TrainingApprovalDialog";
import {
  getTrainingModerationHistory,
  trainingApprovalsBffBasePath,
  useHistoricalTrainingFormConfigurationVersion,
  type TrainingApprovalDecision,
} from "./training-approval.service";
import type { TrainingApprovalReview } from "./training-approval-review.types";
import { resolvePlatformReviewAssetUrl } from "./blog-review-assets";
import {
  normalizeTrainingApprovalCurriculum,
  resolveTrainingApprovalCustomFields,
  trainingModerationNote,
  type TrainingApprovalCustomField,
} from "./training-approval-dossier";
import {
  resolveTrainingApprovalConfiguredSections,
  type TrainingApprovalConfiguredSection,
} from "./training-approval-configured-fields";
import { EnterpriseDisplayName, TenantDisplayName } from "./EventOwnershipNames";
import { approvalActorDisplayName } from "./approval-actor-display";

type DisplayRow = { label: string; value: React.ReactNode; fullWidth?: boolean };

function hasText(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function enumLabel(value: string | null | undefined): string {
  return hasText(value) ? value.replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase()) : "Not provided";
}

function wallClockDateTime(value: string | null | undefined): string {
  return formatTrainingDateTime(value, "Not provided");
}

function priceLabel(price: string | null | undefined, currency: string | null | undefined): string | null {
  if (!hasText(price)) return null;
  const number = Number(price);
  if (Number.isFinite(number) && number === 0) return "Free";
  if (Number.isFinite(number) && hasText(currency)) {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(number);
    } catch {
      return `${price} ${currency}`;
    }
  }
  return hasText(currency) ? `${price} ${currency}` : price;
}

function stringTags(tags: unknown[] | null | undefined): string[] {
  if (!Array.isArray(tags)) return [];
  return tags.filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0);
}

/** Routes only allowlisted Training/Blog/Event asset paths through the authenticated BFF. */
function reviewAssetUrl(value: unknown): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) return null;
  if (/^data:(?:image|video|application\/pdf)[,;]/i.test(trimmed) || trimmed.startsWith("blob:")) return trimmed;
  return safeBlogExternalUrl(resolvePlatformReviewAssetUrl(trimmed));
}

/** External reference links must remain http(s) or safe local paths, never script/data URLs. */
function reviewExternalUrl(value: unknown): string | null {
  return safeBlogExternalUrl(value);
}

function mediaValues(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(mediaValues);
  if (typeof value === "string") return value.split(",").map((item) => item.trim()).filter(Boolean);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const url = [record.url, record.file_url, record.download_url, record.src, record.path, record.meeting_link, record.link]
      .find((item): item is string => typeof item === "string" && item.trim().length > 0);
    return url ? [url.trim()] : Object.values(record).flatMap(mediaValues);
  }
  return [];
}

function readableFieldValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(readableFieldValue).filter(Boolean).join(", ");
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  const preferred = ["label", "name", "title", "value", "description", "address", "city"]
    .map((key) => record[key])
    .map(readableFieldValue)
    .filter(Boolean);
  if (preferred.length) return [...new Set(preferred)].join(", ");
  return Object.entries(record)
    .filter(([key]) => !/^(?:id|uuid|.*_id)$/i.test(key))
    .map(([, item]) => readableFieldValue(item))
    .filter(Boolean)
    .join(", ");
}

function documentFileName(value: string): string {
  const path = value.split(/[?#]/, 1)[0] ?? value;
  const name = path.split("/").filter(Boolean).pop();
  if (!name) return "Document";
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

function firstNonEmptyText(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function CustomFieldValueRenderer({ value: rawValue, type }: { value: unknown; type?: string }) {
  const value = rawValue && typeof rawValue === "object" && !Array.isArray(rawValue) && "value" in (rawValue as Record<string, unknown>)
    ? (rawValue as Record<string, unknown>).value
    : rawValue;
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
    return null;
  }

  const stringValue = typeof value === "string" ? value : "";
  if (type === "date_time") {
    return <span className="whitespace-pre-wrap break-words font-medium text-[#284940]">{formatTrainingDateTimeValue(value)}</span>;
  }
  if (type === "rich_text" || (type !== "url" && /<\/?[a-z][\s\S]*>/i.test(stringValue))) {
    return (
      <div className="prose prose-sm max-w-none rounded-xl border border-[#e1ebe6] bg-white p-3 text-[#284940]">
        <SafeRichText html={stringValue || String(value)} fallback="—" />
      </div>
    );
  }

  const rawUrls = mediaValues(value);
  const isImage = type === "image" || (type === "text" && rawUrls.some((url) => /\.(jpg|jpeg|png|webp|gif|svg)(\?.*)?$/i.test(url) || url.startsWith("data:image/")));
  if (isImage && rawUrls.length) {
    return (
      <div className="flex flex-wrap gap-3">
        {rawUrls.map((rawUrl, index) => {
          const url = reviewAssetUrl(rawUrl);
          if (!url) return null;
          return (
            <div key={`${rawUrl}-${index}`} className="overflow-hidden rounded-xl border border-[#e1ebe6] bg-[#f9fcfa]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Custom upload ${index + 1}`} loading="lazy" className="h-28 w-28 object-cover sm:h-36 sm:w-36" />
              <a href={url} target="_blank" rel="noopener noreferrer" className="block px-2 py-1 text-center text-xs font-semibold text-[#1f6a58] hover:underline">View full</a>
            </div>
          );
        })}
      </div>
    );
  }

  const isVideo = type === "video" || (type === "text" && rawUrls.some((url) => /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url)));
  if (isVideo && rawUrls.length) {
    return (
      <div className="space-y-2">
        {rawUrls.map((rawUrl, index) => {
          const url = reviewAssetUrl(rawUrl);
          if (!url) return null;
          return (
            <div key={`${rawUrl}-${index}`} className="max-w-md rounded-xl border border-[#e1ebe6] bg-black/5 p-2">
              <video controls preload="metadata" src={url} className="max-h-60 w-full rounded-lg" />
              <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-xs font-semibold text-[#1f6a58] hover:underline">Open video link</a>
            </div>
          );
        })}
      </div>
    );
  }

  const isDocument = type === "document" || (type === "text" && rawUrls.some((url) => /\.(pdf|doc|docx|xls|xlsx|txt|zip)(\?.*)?$/i.test(url)));
  if (isDocument && rawUrls.length) {
    return (
      <div className="flex flex-wrap gap-2">
        {rawUrls.map((rawUrl, index) => {
          const url = reviewAssetUrl(rawUrl);
          if (!url) return null;
          return (
            <a key={`${rawUrl}-${index}`} href={url} target="_blank" rel="noopener noreferrer" download className="inline-flex items-center gap-2 rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-4 py-2.5 text-xs font-bold text-[#1f6a58] hover:bg-white hover:shadow-sm">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>{documentFileName(rawUrl)}</span>
            </a>
          );
        })}
      </div>
    );
  }

  if (type === "url" && rawUrls.length) {
    return (
      <div className="flex flex-wrap gap-3">
        {rawUrls.map((rawUrl, index) => {
          const url = reviewExternalUrl(rawUrl);
          if (!url) return null;
          return (
            <a key={`${rawUrl}-${index}`} href={url} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-[#1f6a58] underline hover:text-[#195646]">{rawUrl}</a>
          );
        })}
      </div>
    );
  }

  if (Array.isArray(value) || type === "tags") {
    const items = Array.isArray(value) ? value : stringValue.split(",").map((item) => item.trim()).filter(Boolean);
    return (
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, index) => (
          <span key={`${String(item)}-${index}`} className="rounded-full bg-[#e8f5f0] px-3 py-1 text-xs font-semibold text-[#1f6a58]">{String(item)}</span>
        ))}
      </div>
    );
  }

  if (typeof value === "boolean") {
    return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${value ? "bg-[#e8f6ee] text-[#1f6a58]" : "bg-[#f3f4f6] text-[#6b7280]"}`}>{value ? "Yes" : "No"}</span>;
  }

  if (typeof value === "string" && /^\\d{4}-\\d{2}-\\d{2}/.test(value)) {
    return <span className="whitespace-pre-wrap break-words font-medium text-[#284940]">{wallClockDateTime(value)}</span>;
  }

  return <span className="whitespace-pre-wrap break-words font-medium text-[#284940]">{readableFieldValue(value) || "Not provided"}</span>;
}

function DetailGrid({ rows }: { rows: DisplayRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className={row.fullWidth ? "sm:col-span-2" : ""}>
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

function normalizeSectionKey(title: string | null | undefined): string {
  return typeof title === "string" ? title.trim().toLowerCase().replace(/[^a-z0-9]/g, "") : "";
}

const SECTION_KEY_MAPPING = {
  overview: new Set(["basicinformation", "basicinfo", "trainingoverview", "overview"]),
  schedule: new Set(["schedule", "scheduledelivery", "delivery"]),
  locationHost: new Set(["locationhost", "locationandhost", "location", "venue", "locationvenue"]),
  instructor: new Set(["instructor", "host", "instructordetails", "instructorhostdetails", "instructorhost"]),
  pricing: new Set(["pricingtickets", "pricingandtickets", "pricingcapacity", "pricingandcapacity", "pricing", "capacityregistration", "capacityandregistration", "capacity"]),
  media: new Set(["imagesmedia", "imagesandmedia", "imagesvideosdocuments", "media", "uploads"]),
  curriculum: new Set(["curriculumrequirements", "curriculum", "requirements", "learningobjectives"]),
};

function CustomFieldCards({ fields, className }: { fields: TrainingApprovalCustomField[]; className?: string }) {
  if (fields.length === 0) return null;
  return (
    <div className={className ?? "mt-4 grid grid-cols-1 gap-4 md:grid-cols-2"}>
      {fields.map((field) => (
        <article key={field.id} className="min-w-0 rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">{field.label}</p>
          <div className="mt-2">
            <CustomFieldValueRenderer value={field.value} type={field.type} />
          </div>
        </article>
      ))}
    </div>
  );
}

function ConfiguredTrainingForm({ sections }: { sections: TrainingApprovalConfiguredSection[] }) {
  const { t } = useTranslation("platformConfiguration");
  if (!sections.length) {
    return <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]">{t("trainingApproval.configuredFields.noValues")}</p>;
  }
  return (
    <div className="space-y-6">
      {sections.map((section, index) => (
        <ReviewSection
          key={section.id}
          title={section.title || t("trainingApproval.configuredFields.sectionFallback", { number: index + 1 })}
        >
          {section.description ? <p className="mb-4 whitespace-pre-wrap text-sm text-[#52736a]">{section.description}</p> : null}
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {section.fields.map((field) => (
              <div key={field.id} className="min-w-0">
                <dt className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">{field.label}</dt>
                <dd className="mt-1 min-w-0 break-words">
                  <CustomFieldValueRenderer value={field.value} type={field.type} />
                </dd>
              </div>
            ))}
          </dl>
        </ReviewSection>
      ))}
    </div>
  );
}

type ParsedEbook = {
  subtitle: string | null;
  author: string | null;
  description: string | null;
  completionRule: string | null;
  allowBookmarks: boolean;
  allowNotes: boolean;
  baseVersion: number;
  isPublished: boolean;
  hasContent: boolean;
  pages: Array<{ id: string | number; title: string; content_html: string }>;
};

function parseEbookLessonContent(content: string | null | undefined): ParsedEbook | null {
  if (!content || typeof content !== "string" || !content.trim()) return null;
  const trimmed = content.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    const docCandidate = record.ebook && typeof record.ebook === "object" && !Array.isArray(record.ebook)
      ? (record.ebook as Record<string, unknown>)
      : record;

    const rawPages = Array.isArray(docCandidate.pages)
      ? docCandidate.pages
      : Array.isArray(record.pages)
        ? record.pages
        : null;

    if (!rawPages && !("ebook" in record) && !("completion_rule" in docCandidate)) {
      return null;
    }

    const baseVersion = typeof record.base_version === "number"
      ? record.base_version
      : typeof docCandidate.version === "number"
        ? docCandidate.version
        : 0;

    const status = typeof docCandidate.status === "string"
      ? docCandidate.status.toLowerCase()
      : typeof record.status === "string"
        ? record.status.toLowerCase()
        : "";

    const isPublished = baseVersion > 0 && status !== "draft" && status !== "pending_approval";
    const stripHtml = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();

    const pages = (rawPages ?? []).map((page, index) => {
      const p = typeof page === "object" && page !== null ? (page as Record<string, unknown>) : {};
      const contentHtml = typeof p.content_html === "string"
        ? p.content_html
        : typeof p.content === "string"
          ? p.content
          : "";
      const title = typeof p.title === "string" && p.title.trim() ? p.title.trim() : `Page ${index + 1}`;
      return {
        id: (p.id as string | number) ?? `page-${index + 1}`,
        title,
        content_html: contentHtml,
      };
    });

    const author = typeof docCandidate.author === "string" && docCandidate.author.trim() ? docCandidate.author.trim() : null;
    const subtitle = typeof docCandidate.subtitle === "string" && docCandidate.subtitle.trim() ? docCandidate.subtitle.trim() : null;
    const description = typeof docCandidate.description === "string" && docCandidate.description.trim() ? docCandidate.description.trim() : null;
    const completionRule = typeof docCandidate.completion_rule === "string" && docCandidate.completion_rule.trim() ? docCandidate.completion_rule.trim() : null;

    const hasReadablePage = pages.some((p) => stripHtml(p.content_html).length > 0);
    const hasContent = hasReadablePage || Boolean(description);

    return {
      subtitle,
      author,
      description,
      completionRule,
      allowBookmarks: docCandidate.allow_bookmarks !== false,
      allowNotes: docCandidate.allow_notes !== false,
      baseVersion,
      isPublished,
      hasContent,
      pages,
    };
  } catch {
    return null;
  }
}

function EbookLessonContentView({ ebook }: { ebook: ParsedEbook | null }) {
  if (!ebook) {
    return (
      <div className="mt-3 rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">eBook Content</span>
            <span className="rounded-full border border-[#f0d9a8] bg-[#fffaf0] px-2.5 py-0.5 text-xs font-semibold text-[#8a5a00]">
              Draft (Unpublished)
            </span>
          </div>
        </div>
        <p className="mt-3 text-xs text-[#52736a]">No eBook content has been added to this lesson yet.</p>
      </div>
    );
  }

  const pageCount = ebook.pages.length;
  const stripHtml = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
  const pagesWithContent = ebook.pages.filter((p) => stripHtml(p.content_html).length > 0);

  return (
    <div className="mt-3 rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">eBook Content</span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              ebook.isPublished
                ? "border-[#bce8d1] bg-[#effaf4] text-[#167550]"
                : "border-[#f0d9a8] bg-[#fffaf0] text-[#8a5a00]"
            }`}
          >
            {ebook.isPublished ? "Published" : "Draft (Unpublished)"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#52736a]">
          {pageCount > 0 ? (
            <span className="font-semibold text-[#284940]">
              {pageCount} {pageCount === 1 ? "page" : "pages"}
            </span>
          ) : null}
          {ebook.completionRule ? (
            <span className="rounded-md border border-[#e1ebe6] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#284940]">
              Rule: {ebook.completionRule.replace(/_/g, " ")}
            </span>
          ) : null}
        </div>
      </div>

      {/* Metadata */}
      {(ebook.author || ebook.subtitle || ebook.description) ? (
        <div className="mt-3 space-y-1 rounded-xl border border-[#e1ebe6] bg-white p-3 text-xs text-[#52736a]">
          {ebook.author ? (
            <p>
              <span className="font-semibold text-[#284940]">Author:</span> {ebook.author}
            </p>
          ) : null}
          {ebook.subtitle ? (
            <p>
              <span className="font-semibold text-[#284940]">Subtitle:</span> {ebook.subtitle}
            </p>
          ) : null}
          {ebook.description ? (
            <p className="mt-1 whitespace-pre-wrap text-[#284940]">{ebook.description}</p>
          ) : null}
        </div>
      ) : null}

      {/* Capabilities */}
      <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-[#52736a]">
        <span className="rounded-full border border-[#e1ebe6] bg-white px-2.5 py-0.5">
          Bookmarks {ebook.allowBookmarks ? "enabled" : "disabled"}
        </span>
        <span className="rounded-full border border-[#e1ebe6] bg-white px-2.5 py-0.5">
          Notes {ebook.allowNotes ? "enabled" : "disabled"}
        </span>
      </div>

      {/* Content display */}
      {!ebook.hasContent ? (
        <div className="mt-3 rounded-xl border border-[#e1ebe6] bg-white p-3 text-xs text-[#7f9d94]">
          <p className="font-semibold text-[#52736a]">
            {pageCount > 0
              ? `${pageCount} ${pageCount === 1 ? "page" : "pages"} created, but no page content has been published yet.`
              : "No eBook page content has been added yet."}
          </p>
          <p className="mt-0.5">
            This eBook lesson is currently in draft mode without published content.
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {pagesWithContent.map((page, index) => (
            <div key={page.id} className="rounded-xl border border-[#e1ebe6] bg-white p-3">
              <div className="flex items-center justify-between border-b border-[#f0f4f2] pb-2">
                <p className="text-xs font-bold text-[#06201c]">{page.title || `Page ${index + 1}`}</p>
                <span className="text-[10px] font-semibold text-[#7f9d94]">
                  Page {index + 1} of {pagesWithContent.length}
                </span>
              </div>
              <div className="prose prose-sm mt-2 max-w-none text-[#284940]">
                <SafeRichText html={page.content_html} fallback="No content for this page." />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Renders the complete backend-backed Training dossier for Super Admin review without mutation controls. */
export default function TrainingApprovalReview({
  training,
  approvalPending,
  approvalError,
  onDecision,
}: {
  training: TrainingApprovalReview;
  approvalPending: boolean;
  approvalError: string | null;
  onDecision: (action: TrainingApprovalDecision, reason?: string) => void;
}) {
  const { t } = useTranslation("platformConfiguration");
  const [decision, setDecision] = useState<TrainingApprovalDecision | null>(null);
  const approveButtonRef = useRef<HTMLButtonElement>(null);
  const closeConfirmation = () => {
    setDecision(null);
    window.setTimeout(() => approveButtonRef.current?.focus(), 0);
  };

  const historicalForm = useHistoricalTrainingFormConfigurationVersion(
    training.form_configuration_id,
    training.form_configuration_version_id,
    training.id,
    trainingApprovalsBffBasePath,
  );

  const basePrice = priceLabel(training.price, training.currency);
  const tags = stringTags(training.tags);
  const sectionCount = Array.isArray(training.sections) ? training.sections.length : null;
  const assessmentCount = Array.isArray(training.assessments) ? training.assessments.length : null;

  const historyQuery = useQuery({
    queryKey: ["trainings", "moderation-history", training.id],
    queryFn: () => getTrainingModerationHistory(training.id, trainingApprovalsBffBasePath),
    staleTime: 30_000,
    retry: 1,
  });
  const history = historyQuery.data ?? [];

  const trainingRecord = training as Record<string, unknown>;
  const configuredSections = useMemo(
    () => resolveTrainingApprovalConfiguredSections(trainingRecord, historicalForm.data),
    [trainingRecord, historicalForm.data],
  );
  const rawCustomValues = trainingRecord.custom_values ?? trainingRecord.customValues;
  const customFields = useMemo(
    () => resolveTrainingApprovalCustomFields(rawCustomValues, historicalForm.data),
    [rawCustomValues, historicalForm.data],
  );
  const customFieldsBySection = useMemo(() => {
    const overviewFields: TrainingApprovalCustomField[] = [];
    const scheduleFields: TrainingApprovalCustomField[] = [];
    const locationFields: TrainingApprovalCustomField[] = [];
    const instructorFields: TrainingApprovalCustomField[] = [];
    const pricingFields: TrainingApprovalCustomField[] = [];
    const mediaFields: TrainingApprovalCustomField[] = [];
    const curriculumFields: TrainingApprovalCustomField[] = [];
    const otherGroups: Array<{ title: string; fields: TrainingApprovalCustomField[] }> = [];

    for (const field of customFields) {
      const key = normalizeSectionKey(field.sectionTitle);
      if (SECTION_KEY_MAPPING.overview.has(key)) {
        overviewFields.push(field);
      } else if (SECTION_KEY_MAPPING.schedule.has(key)) {
        scheduleFields.push(field);
      } else if (SECTION_KEY_MAPPING.locationHost.has(key)) {
        locationFields.push(field);
      } else if (SECTION_KEY_MAPPING.instructor.has(key)) {
        instructorFields.push(field);
      } else if (SECTION_KEY_MAPPING.pricing.has(key)) {
        pricingFields.push(field);
      } else if (SECTION_KEY_MAPPING.media.has(key)) {
        mediaFields.push(field);
      } else if (SECTION_KEY_MAPPING.curriculum.has(key)) {
        curriculumFields.push(field);
      } else {
        let group = otherGroups.find((g) => normalizeSectionKey(g.title) === key);
        if (!group) {
          const displayTitle = field.sectionTitle?.trim() || "Additional Configuration";
          group = { title: displayTitle, fields: [] };
          otherGroups.push(group);
        }
        group.fields.push(field);
      }
    }

    return {
      overviewFields,
      scheduleFields,
      locationFields,
      instructorFields,
      pricingFields,
      mediaFields,
      curriculumFields,
      otherGroups,
    };
  }, [customFields]);
  const curriculum = useMemo(() => normalizeTrainingApprovalCurriculum(training.sections), [training.sections]);

  // Media resolution
  const primaryImage = training.primary_image;
  const galleryImages = Array.isArray(training.gallery_images)
    ? training.gallery_images.filter((img): img is string => typeof img === "string" && img.trim().length > 0)
    : [];
  const promoVideo = training.promotional_video ?? training.promotional_video_url;
  const documents = Array.isArray(training.documents)
    ? training.documents
    : Array.isArray(training.notes_documents)
      ? training.notes_documents
      : [];
  const primaryImageUrl = reviewAssetUrl(primaryImage);
  const galleryImageUrls = galleryImages.map((image) => ({ raw: image, url: reviewAssetUrl(image) })).filter((entry) => entry.url);
  const promoVideoUrl = reviewAssetUrl(promoVideo);
  const documentLinks = documents.flatMap((document, index) => {
    const raw = typeof document === "string" ? document : (document as { url?: unknown } | null)?.url;
    const name = typeof document === "string" ? documentFileName(document) : (document as { name?: unknown } | null)?.name;
    const url = reviewAssetUrl(raw);
    return url ? [{ url, label: typeof name === "string" && name.trim() ? name : `Document ${index + 1}` }] : [];
  });
  const notesPdfUrl = reviewAssetUrl(training.notes_pdf_url);
  const instructorPhotoUrl = reviewAssetUrl(training.instructor_photo);
  const meetingLinkUrl = reviewExternalUrl(training.meeting_link);
  const hasMedia = Boolean(primaryImageUrl || galleryImageUrls.length > 0 || promoVideoUrl || documentLinks.length > 0 || notesPdfUrl || customFieldsBySection.mediaFields.length > 0);

  // Schedule resolution
  const hasSchedule = Boolean(
    hasText(training.start_date) ||
    hasText(training.end_date) ||
    hasText(training.start_time) ||
    hasText(training.end_time) ||
    hasText(training.time_zone) ||
    hasText(training.duration) ||
    hasText(training.venue) ||
    hasText(training.address) ||
    hasText(training.meeting_link) ||
    hasText(training.meeting_provider) ||
    customFieldsBySection.scheduleFields.length > 0 ||
    customFieldsBySection.locationFields.length > 0,
  );

  // Instructor resolution
  const instructorName = training.instructor?.name ?? training.instructor_name;
  const instructorBio = training.instructor?.bio ?? training.instructor_bio;
  const instructorRole = training.instructor?.role;
  const hasInstructor = Boolean(instructorName || instructorBio || training.instructor_credentials || instructorPhotoUrl || customFieldsBySection.instructorFields.length > 0);

  // Objectives & Requirements
  const learningObjectives = Array.isArray(training.learning_objectives)
    ? training.learning_objectives.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : typeof training.learning_objectives === "string"
      ? training.learning_objectives.split(/\r?\n/).filter(Boolean)
      : [];
  const prerequisites = Array.isArray(training.prerequisites)
    ? training.prerequisites.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : typeof training.prerequisites === "string"
      ? [training.prerequisites]
      : [];
  const hasCurriculum = Boolean(
    learningObjectives.length > 0 ||
    hasText(training.requirements) ||
    prerequisites.length > 0 ||
    hasText(training.target_audience) ||
    hasText(training.level) ||
    hasText(training.difficulty_level) ||
    customFieldsBySection.curriculumFields.length > 0,
  );

  // FAQs
  const faqs = Array.isArray(training.faqs) ? training.faqs : [];

  return (
    <div className="mt-5 space-y-6 text-sm text-[#52736a]">
      {historicalForm.data ? (
        <>
          <ConfiguredTrainingForm sections={configuredSections} />
          <ReviewSection title={t("trainingApproval.configuredFields.adminDetails")}>
            <DetailGrid rows={[
              { label: "Enterprise", value: <EnterpriseDisplayName enterpriseId={training.enterprise_id} eventEnterpriseName={training.enterprise_name} /> },
              { label: "Tenant", value: <TenantDisplayName tenantId={training.tenant_id} /> },
              { label: "Current status", value: enumLabel(training.status) },
            ]} />
          </ReviewSection>
        </>
      ) : (
        <>
          <div role={historicalForm.isLoading ? "status" : "alert"} className="rounded-xl border border-[#f2c7c2] bg-[#fff7f5] p-4">
            <p>{t(historicalForm.isLoading ? "trainingApproval.configuredFields.loading" : historicalForm.isError ? "trainingApproval.configuredFields.loadError" : "trainingApproval.configuredFields.unavailable")}</p>
            {!historicalForm.isLoading ? (
              <button
                type="button"
                onClick={() => void historicalForm.refetch()}
                className="mt-2 font-semibold text-[#1f6a58] underline"
              >
                {t("trainingApproval.configuredFields.retry")}
              </button>
            ) : null}
          </div>
      {/* 1. Training Overview */}
      <ReviewSection title="Training Overview">
        <DetailGrid
          rows={[
            { label: "Training title", value: training.title },
            ...(hasText(training.description) ? [{ label: "Description", value: training.description }] : []),
            { label: "Category", value: training.category },
            ...(hasText(training.subcategory) ? [{ label: "Subcategory", value: training.subcategory }] : []),
            { label: "Status", value: enumLabel(training.status) },
            ...(hasText(training.delivery_mode) ? [{ label: "Delivery mode", value: enumLabel(training.delivery_mode) }] : []),
            ...(hasText(training.course_type) ? [{ label: "Course type", value: enumLabel(training.course_type) }] : []),
          ]}
        />
        {tags.length ? (
          <div className="mt-4">
            <p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">Tags</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span key={tag} className="rounded-full bg-[#edf3f0] px-3 py-1 font-semibold text-[#284940]">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        <CustomFieldCards fields={customFieldsBySection.overviewFields} />
      </ReviewSection>

      {/* 2. Enterprise & Ownership */}
      <ReviewSection title="Enterprise / Ownership">
        <DetailGrid
          rows={[
            {
              label: "Enterprise",
              value: <EnterpriseDisplayName enterpriseId={training.enterprise_id} eventEnterpriseName={training.enterprise_name} />,
            },
            { label: "Tenant", value: <TenantDisplayName tenantId={training.tenant_id} /> },
            ...(hasText(training.location_id) ? [{ label: "Location", value: training.location_id }] : []),
          ]}
        />
      </ReviewSection>

      {/* 3. Schedule & Delivery */}
      {hasSchedule ? (
        <ReviewSection title="Schedule & Delivery">
          <DetailGrid
            rows={[
              ...(hasText(training.start_date) || hasText(training.end_date)
                ? [{
                    label: "Schedule",
                    value: formatTrainingScheduleRange({
                      startDate: training.start_date,
                      startTime: training.start_time,
                      endDate: training.end_date,
                      endTime: training.end_time,
                    }, "Not provided"),
                  }]
                : []),
              ...(hasText(training.start_date) || hasText(training.start_time)
                ? [{ label: "Starts", value: formatTrainingDateTimeWithTime(training.start_date, training.start_time, "Not provided") }]
                : []),
              ...(hasText(training.end_date) || hasText(training.end_time)
                ? [{ label: "Ends", value: formatTrainingDateTimeWithTime(training.end_date, training.end_time, "Not provided") }]
                : []),
              ...(hasText(training.time_zone) ? [{ label: "Time Zone", value: training.time_zone }] : []),
              ...(hasText(training.duration) ? [{ label: "Duration", value: training.duration }] : []),
              ...(hasText(training.venue) ? [{ label: "Venue", value: training.venue }] : []),
              ...(hasText(training.address) ? [{ label: "Address", value: training.address }] : []),
              ...(hasText(training.meeting_provider) || hasText(training.meeting_platform)
                ? [{ label: "Meeting Provider", value: enumLabel(training.meeting_provider ?? training.meeting_platform) }]
                : []),
              ...(meetingLinkUrl
                ? [
                    {
                      label: "Meeting Link",
                      value: (
                        <a
                          href={meetingLinkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-all font-semibold text-[#1f6a58] underline"
                        >
                          {meetingLinkUrl}
                        </a>
                      ),
                    },
                  ]
                : []),
              ...(hasText(training.enrolment_start) ? [{ label: "Enrolment Opens", value: wallClockDateTime(training.enrolment_start) }] : []),
              ...(hasText(training.enrolment_end) ? [{ label: "Enrolment Closes", value: wallClockDateTime(training.enrolment_end) }] : []),
            ]}
          />
          <CustomFieldCards fields={[...customFieldsBySection.scheduleFields, ...customFieldsBySection.locationFields]} />
        </ReviewSection>
      ) : null}

      {/* 4. Instructor & Host */}
      {hasInstructor ? (
        <ReviewSection title="Instructor / Host Details">
          <DetailGrid
            rows={[
              ...(hasText(instructorName) ? [{ label: "Instructor Name", value: instructorName }] : []),
              ...(hasText(instructorRole) ? [{ label: "Role", value: instructorRole }] : []),
              ...(hasText(instructorBio) ? [{ label: "Bio", value: instructorBio }] : []),
              ...(hasText(training.instructor_credentials) ? [{ label: "Credentials", value: training.instructor_credentials }] : []),
            ]}
          />
          {instructorPhotoUrl ? (
            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">Instructor Photo</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={instructorPhotoUrl}
                alt="Instructor"
                loading="lazy"
                className="mt-2 h-24 w-24 rounded-full border border-[#e1ebe6] object-cover"
              />
            </div>
          ) : null}
          <CustomFieldCards fields={customFieldsBySection.instructorFields} />
        </ReviewSection>
      ) : null}

      {/* 5. Pricing & Capacity */}
      {(basePrice || hasText(training.capacity) || hasText(training.promo_price) || hasText(training.coupon_code) || customFieldsBySection.pricingFields.length > 0) ? (
        <ReviewSection title="Pricing & Capacity">
          <DetailGrid
            rows={[
              ...(basePrice ? [{ label: "Base Price", value: basePrice }] : []),
              ...(basePrice ? [{ label: "Admission", value: Number(training.price) === 0 ? "Free" : "Paid" }] : []),
              ...(hasText(training.promo_price) ? [{ label: "Promo Price", value: priceLabel(training.promo_price, training.currency) }] : []),
              ...(hasText(training.coupon_code) ? [{ label: "Coupon Code", value: training.coupon_code }] : []),
              ...(hasText(training.capacity) ? [{ label: "Capacity", value: `${training.capacity} participants` }] : []),
            ]}
          />
          <CustomFieldCards fields={customFieldsBySection.pricingFields} />
        </ReviewSection>
      ) : null}

      {/* 6. Media & Uploads */}
      {hasMedia ? (
        <ReviewSection title="Images, Videos & Documents">
          <div className="space-y-4">
            {primaryImageUrl ? (
              <div>
                <p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">Primary Image</p>
                <div className="mt-2 overflow-hidden rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={primaryImageUrl} alt={`${training.title} primary`} loading="lazy" className="max-h-72 w-full rounded-lg object-contain" />
                  <a href={primaryImageUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-semibold text-[#1f6a58] underline hover:text-[#195646]">Open original image</a>
                </div>
              </div>
            ) : null}

            {galleryImageUrls.length ? (
              <div>
                <p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">Gallery Images</p>
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {galleryImageUrls.map((image, index) => (
                    <div key={`${image.raw}-${index}`} className="overflow-hidden rounded-xl border border-[#e1ebe6] bg-[#f9fcfa]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image.url ?? ""} alt={`Gallery ${index + 1}`} loading="lazy" className="h-32 w-full object-cover" />
                      <a href={image.url ?? ""} target="_blank" rel="noopener noreferrer" className="block px-2 py-1 text-center text-xs font-semibold text-[#1f6a58] hover:underline">View full</a>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {promoVideoUrl ? (
              <div>
                <p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">Promotional Video</p>
                <div className="mt-2 max-w-lg rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] p-2">
                  <video controls preload="metadata" src={promoVideoUrl} className="max-h-64 w-full rounded-lg" />
                  <a href={promoVideoUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-semibold text-[#1f6a58] underline">Open video link</a>
                </div>
              </div>
            ) : null}

            {documentLinks.length || notesPdfUrl ? (
              <div>
                <p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">Documents & Course Notes</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {documentLinks.map((document, index) => (
                    <a key={`${document.url}-${index}`} href={document.url} target="_blank" rel="noopener noreferrer" download className="inline-flex items-center gap-2 rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-4 py-2 text-xs font-bold text-[#1f6a58] hover:bg-white hover:shadow-sm">
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <span>{document.label}</span>
                    </a>
                  ))}
                  {notesPdfUrl ? (
                    <a href={notesPdfUrl} target="_blank" rel="noopener noreferrer" download className="inline-flex items-center gap-2 rounded-xl border border-[#8a5a00] bg-[#fffaf0] px-4 py-2 text-xs font-bold text-[#8a5a00] hover:bg-white">
                      <span>Notes PDF</span>
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
          <CustomFieldCards fields={customFieldsBySection.mediaFields} />
        </ReviewSection>
      ) : null}

      {/* 7. Configured Sections (e.g. Additional Configuration) */}
      {customFieldsBySection.otherGroups.map((group) => (
        <ReviewSection key={group.title} title={group.title}>
          <CustomFieldCards fields={group.fields} />
        </ReviewSection>
      ))}

      {/* 8. Learning Objectives & Prerequisites */}
      {hasCurriculum ? (
        <ReviewSection title="Curriculum & Requirements">
          <DetailGrid
            rows={[
              ...(hasText(training.requirements) ? [{ label: "Requirements", value: training.requirements }] : []),
              ...(prerequisites.length ? [{ label: "Prerequisites", value: prerequisites.join(", ") }] : []),
              ...(hasText(training.target_audience) ? [{ label: "Target Audience", value: training.target_audience }] : []),
              ...(hasText(training.difficulty_level) || hasText(training.level)
                ? [{ label: "Difficulty Level", value: enumLabel(training.difficulty_level ?? training.level) }]
                : []),
            ]}
          />
          {learningObjectives.length ? (
            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">Learning Objectives</p>
              <ul className="mt-2 list-inside list-disc space-y-1 font-medium text-[#284940]">
                {learningObjectives.map((obj, i) => (
                  <li key={i}>{obj}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <CustomFieldCards fields={customFieldsBySection.curriculumFields} />
        </ReviewSection>
      ) : null}

      {/* 9. FAQs */}
      {faqs.length > 0 ? (
        <ReviewSection title="Frequently Asked Questions">
          <div className="space-y-3">
            {faqs.map((faq, i) => {
              const q = faq.question ?? faq.q ?? `Question ${i + 1}`;
              const a = faq.answer ?? faq.a ?? "";
              return (
                <article key={i} className="rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4 shadow-xs">
                  <p className="font-bold text-[#06201c]">{q}</p>
                  {a ? <p className="mt-1 text-sm text-[#52736a]">{a}</p> : null}
                </article>
              );
            })}
          </div>
        </ReviewSection>
      ) : null}
        </>
      )}

      {/* 10. Full Course Curriculum */}
      {(curriculum.length > 0 || sectionCount !== null || assessmentCount !== null) ? (
        <ReviewSection title="Course Curriculum">
          {curriculum.length > 0 ? (
            <div className="space-y-4">
              {curriculum.map((session, sessionIndex) => (
                <article key={session.id} className="rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">Session {sessionIndex + 1}</p>
                      <h4 className="mt-1 font-bold text-[#06201c]">{session.title}</h4>
                    </div>
                    <span className="rounded-full bg-[#edf3f0] px-3 py-1 text-xs font-bold text-[#284940]">{session.lessons.length} {session.lessons.length === 1 ? "lesson" : "lessons"}</span>
                  </div>
                  {session.lessons.length > 0 ? (
                    <ol className="mt-4 space-y-3">
                      {session.lessons.map((lesson, lessonIndex) => {
                        const lessonVideoUrl = reviewAssetUrl(lesson.videoUrl);
                        const lessonAudioUrl = reviewAssetUrl(lesson.audioUrl);
                        const lessonDocuments = lesson.documents
                          .map((document) => ({ raw: document, url: reviewAssetUrl(document) }))
                          .filter((document): document is { raw: string; url: string } => Boolean(document.url));
                        const parsedEbook = parseEbookLessonContent(lesson.content);
                        const isEbookLesson = (lesson.type ?? "").toLowerCase().replace(/[\s-_]/g, "") === "ebook" || Boolean(parsedEbook);
                        const hasLessonAsset = Boolean(lesson.content || lessonVideoUrl || lessonAudioUrl || lessonDocuments.length || isEbookLesson);
                        return (
                          <li key={lesson.id} className="rounded-xl border border-[#e1ebe6] bg-white p-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#cfe0d8] text-xs text-[#7f9d94]">{lessonIndex + 1}</span>
                              <p className="font-semibold text-[#06201c]">{lesson.title}</p>
                              {lesson.type ? <span className="rounded-full bg-[#e8f6ee] px-2 py-0.5 text-[10px] font-bold text-[#1f6a58]">{enumLabel(lesson.type)}</span> : null}
                            </div>
                            {lesson.scheduledAt ? (
                              <p className="mt-1 text-xs font-semibold text-[#52736a]">{formatTrainingDateTime(lesson.scheduledAt)}</p>
                            ) : null}
                            {isEbookLesson ? (
                              <EbookLessonContentView ebook={parsedEbook} />
                            ) : lesson.content ? (
                              /<\/?[a-z][\s\S]*>/i.test(lesson.content) ? (
                                <div className="prose prose-sm mt-3 max-w-none rounded-lg border border-[#e1ebe6] bg-[#f9fcfa] p-3 text-[#284940]">
                                  <SafeRichText html={lesson.content} fallback="—" />
                                </div>
                              ) : (
                                <p className="mt-3 whitespace-pre-wrap text-sm text-[#52736a]">{lesson.content}</p>
                              )
                            ) : null}
                            {lessonVideoUrl ? (
                              <div className="mt-3 max-w-lg rounded-lg border border-[#e1ebe6] bg-[#f9fcfa] p-2">
                                <video controls preload="metadata" src={lessonVideoUrl} className="max-h-56 w-full rounded-md" />
                                <a href={lessonVideoUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-semibold text-[#1f6a58] underline">Open video link</a>
                              </div>
                            ) : null}
                            {lessonAudioUrl ? <audio controls preload="metadata" src={lessonAudioUrl} className="mt-3 w-full" /> : null}
                            {lessonDocuments.length > 0 ? (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {lessonDocuments.map((document, documentIndex) => (
                                  <a key={`${document.raw}-${documentIndex}`} href={document.url} target="_blank" rel="noopener noreferrer" download className="inline-flex items-center gap-1.5 rounded-full border border-[#cfe0d8] bg-[#f4faf7] px-3 py-1.5 text-xs font-bold text-[#1f6a58] hover:bg-white">
                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    <span>{documentFileName(document.raw)}</span>
                                  </a>
                                ))}
                              </div>
                            ) : null}
                            {!hasLessonAsset ? <p className="mt-2 text-xs text-[#7f9d94]">No lesson assets recorded.</p> : null}
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="mt-3 text-xs text-[#7f9d94]">No lessons in this session.</p>
                  )}
                </article>
              ))}
            </div>
          ) : null}
          {assessmentCount !== null ? (
            <p className="mt-4 text-xs text-[#7f9d94]">{assessmentCount} {assessmentCount === 1 ? "assessment" : "assessments"} recorded.</p>
          ) : null}
        </ReviewSection>
      ) : null}

      {/* 11. Record Information */}
      <ReviewSection title="Record Information">
        <DetailGrid
          rows={[
            { label: "Current status", value: enumLabel(training.status) },
            ...(hasText(training.created_at) ? [{ label: "Created", value: wallClockDateTime(training.created_at) }] : []),
            ...(hasText(training.updated_at) ? [{ label: "Last updated", value: wallClockDateTime(training.updated_at) }] : []),
          ]}
        />
      </ReviewSection>

      {/* 12. Moderation History */}
      <ReviewSection title="Moderation History">
        {firstNonEmptyText(training.last_admin_notes, training.admin_notes) ? (
          <div className="mb-4 rounded-xl border border-[#f0d9a8] bg-[#fffaf0] p-4">
            <p className="text-xs font-bold uppercase tracking-[.08em] text-[#8a5a00]">Latest reviewer feedback</p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-[#6b4f1d]">{firstNonEmptyText(training.last_admin_notes, training.admin_notes)}</p>
          </div>
        ) : null}
        {historyQuery.isLoading ? (
          <p className="text-xs text-[#7f9d94]">Loading history…</p>
        ) : history.length === 0 ? (
          <p className="text-xs text-[#7f9d94]">No moderation history recorded for this training.</p>
        ) : (
          <ol className="relative ml-3 space-y-5 border-l-2 border-[#e1ebe6]">
            {history.map((entry, index) => {
              const label = entry.action ?? entry.status ?? "—";
              const from = entry.from_status;
              const to = entry.to_status ?? entry.status;
              const reason = trainingModerationNote(entry);
              const isCancellation = [label, to].some((val) => typeof val === "string" && val.toLowerCase().includes("cancel"));
              const who = approvalActorDisplayName(entry.performed_by);
              const when = entry.created_at ?? entry.timestamp;
              return (
                <li
                  key={entry.id ?? `history-${index}`}
                  className="relative pl-6 before:absolute before:left-[-5px] before:top-1 before:h-2 before:w-2 before:rounded-full before:bg-[#1f6a58]"
                >
                  <p className="font-bold text-[#284940]">
                    {enumLabel(String(label))}
                    {from && to ? (
                      <span className="font-normal text-[#52736a]">
                        {" "}
                        — {enumLabel(String(from))} → {enumLabel(String(to))}
                      </span>
                    ) : null}
                  </p>
                  {who ? <p className="text-xs text-[#7f9d94]">by {who}</p> : null}
                  {hasText(reason) ? (
                    <p className="mt-1 rounded-lg bg-[#f9fcfa] px-3 py-2 text-xs text-[#52736a]">
                      {isCancellation ? "Cancellation reason: " : ""}
                      {reason}
                    </p>
                  ) : null}
                  {hasText(when) ? <p className="mt-1 text-xs text-[#7f9d94]">{wallClockDateTime(when)}</p> : null}
                </li>
              );
            })}
          </ol>
        )}
      </ReviewSection>

      {/* 13. Super Admin Review Actions */}
      {training.status === "pending_approval" ? (
        <section className="rounded-2xl border border-[#cde5db] bg-[#f4faf7] p-5">
          <h3 className="text-lg font-bold text-[#06201c]">Review this Training</h3>
          <p className="mt-2">Approve it, request a revision, or reject it using the backend approval workflow.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              ref={approveButtonRef}
              type="button"
              onClick={() => setDecision("approve")}
              disabled={approvalPending}
              className="h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#185447] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Approve Training
            </button>
            <button
              type="button"
              onClick={() => setDecision("request_changes")}
              disabled={approvalPending}
              className="h-11 rounded-full border border-[#b7791f] px-5 text-sm font-bold text-[#8a5a00] transition hover:bg-[#fff4dc] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Request Changes
            </button>
            <button
              type="button"
              onClick={() => setDecision("reject")}
              disabled={approvalPending}
              className="h-11 rounded-full border border-[#b42318] px-5 text-sm font-bold text-[#b42318] transition hover:bg-[#fff0ee] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Reject Training
            </button>
          </div>
        </section>
      ) : null}

      <TrainingApprovalDialog
        action={decision}
        trainingTitle={training.title}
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
