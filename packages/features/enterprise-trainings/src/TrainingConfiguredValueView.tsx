"use client";

import { useCallback, useState } from "react";
import { SafeRichText } from "@ihp/enterprise-dashboard";
import { formatTrainingDateTimeValue } from "@ihp/shared";

import type { TrainingConfiguredDisplayField, TrainingConfiguredDisplaySection } from "./training-configured-display";
import { normalizeTrainingDisplayMedia, normalizeTrainingDisplayUrl } from "./training-media-display";
import { ActiveMediaPreview, TrainingImageThumbnail, TrainingMediaModal, TrainingVideoInlinePlayer } from "./TrainingMediaComponents";

function FaqIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 text-[#1f6a58]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg className="inline-block h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
    </svg>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Renders the non-URL parts of a composite meeting-link field beneath the link. */
function ConfiguredUrlDetails({ value }: { value: unknown }) {
  if (!isRecord(value)) return null;
  // A delivery composite may be nested inside the resolver's outer composite.
  const nested = [value.meeting_link, value.meetingLink, value.url, value.link, value.value]
    .find((candidate): candidate is Record<string, unknown> => isRecord(candidate));
  const readText = (key: string): string => {
    for (const source of isRecord(nested) ? [value, nested] : [value]) {
      const candidate = source[key];
      if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    }
    return "";
  };
  const provider = readText("meeting_provider");
  const instructions = readText("delivery_instructions");
  if (!provider && !instructions) return null;
  return (
    <div className="mt-1 space-y-0.5 text-xs text-[#52736a]">
      {provider ? <p><span className="font-semibold">Provider:</span> {provider}</p> : null}
      {instructions ? <p><span className="font-semibold">Instructions:</span> {instructions}</p> : null}
    </div>
  );
}

function textFromValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(textFromValue).filter(Boolean).join(", ");
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const preferred = [record.name, record.title, record.label, record.value]
      .map(textFromValue)
      .filter(Boolean);
    if (preferred.length) return preferred.join(" ");
    return Object.values(record).flatMap(textFromValue).filter(Boolean).join(" · ");
  }
  return "";
}

function FaqValue({ value }: { value: unknown }) {
  const entries = Array.isArray(value) ? value : [value];
  const items = entries
    .map((entry, index) => {
      if (entry && typeof entry === "object" && !Array.isArray(entry)) {
        const record = entry as Record<string, unknown>;
        const question = textFromValue(record.question ?? record.q);
        const answer = textFromValue(record.answer ?? record.a);
        return question || answer ? { id: `faq-${index}`, question: question || `Question ${index + 1}`, answer } : null;
      }
      const text = textFromValue(entry);
      return text ? { id: `faq-${index}`, question: text, answer: "" } : null;
    })
    .filter((item): item is { id: string; question: string; answer: string } => item !== null);
  if (!items.length) return null;
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.id} className="rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] px-4 py-3">
          <p className="flex items-start gap-2 text-sm font-bold text-[#06201c]"><FaqIcon />{item.question}</p>
          {item.answer ? <p className="mt-1 whitespace-pre-wrap break-words text-sm text-[#52736a]">{item.answer}</p> : null}
        </div>
      ))}
    </div>
  );
}

/** Renders one configured field value with schema-aware, sanitized, normalized media display. */
export function TrainingConfiguredFieldValue({ field }: { field: TrainingConfiguredDisplayField }) {
  const [activeMedia, setActiveMedia] = useState<ActiveMediaPreview | null>(null);
  const closeMedia = useCallback(() => setActiveMedia(null), []);
  const imageItems = normalizeTrainingDisplayMedia(field.value, "image");
  const videoItems = normalizeTrainingDisplayMedia(field.value, "video");
  const documentItems = normalizeTrainingDisplayMedia(field.value, "document");
  const firstUrl = normalizeTrainingDisplayUrl(field.value);

  return (
    <div className="training-detail-item min-w-0">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{field.label}</p>
      <div className="mt-1 min-w-0 text-sm text-[#06201c]">
        {field.kind === "date_time" ? (
          <p className="break-words font-medium">{formatTrainingDateTimeValue(field.value)}</p>
        ) : field.kind === "rich_text" ? (
          <SafeRichText
            html={textFromValue(field.value)}
            className="prose prose-sm max-w-none rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] p-3 text-[#284940]"
          />
        ) : field.kind === "image" ? (
          imageItems.length ? (
            <div className="flex flex-wrap gap-2">
              {imageItems.map((item) => (
                <TrainingImageThumbnail
                  key={item.id}
                  url={item.url}
                  alt={`${field.label} preview`}
                  onPreview={() => setActiveMedia({ type: "image", url: item.url, title: item.label })}
                />
              ))}
            </div>
          ) : null
        ) : field.kind === "video" ? (
          videoItems.length ? (
            <div className="grid gap-3 lg:grid-cols-2">
              {videoItems.map((item) => (
                <div key={item.id} className="rounded-xl border border-[#d7e5df] bg-[#edf3f0] p-2">
                  <p className="px-1 pb-2 text-xs font-bold text-[#06201c]">{item.label}</p>
                  <TrainingVideoInlinePlayer
                    url={item.url}
                    title={item.label}
                    onExpand={() => setActiveMedia({ type: "video", url: item.url, title: item.label })}
                  />
                </div>
              ))}
            </div>
          ) : null
        ) : field.kind === "document" ? (
          documentItems.length ? (
            <div className="flex flex-wrap gap-2">
              {documentItems.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="inline-flex max-w-full items-center gap-2 rounded-xl border border-[#cfe0d8] bg-[#edf3f0] px-3.5 py-2 text-xs font-bold text-[#1f6a58] transition hover:bg-white hover:shadow-xs"
                >
                  <DocumentIcon />
                  <span className="max-w-[210px] truncate">{item.label}</span>
                </a>
              ))}
            </div>
          ) : null
        ) : field.kind === "url" ? (
          firstUrl ? (
            <div className="space-y-1">
              <a
                href={firstUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 break-all font-semibold text-[#1f6a58] underline hover:text-[#06201c]"
              >
                {firstUrl}
                <ExternalLinkIcon />
              </a>
              <ConfiguredUrlDetails value={field.value} />
            </div>
          ) : (
            <p className="font-medium text-[#7f9d94]">Not provided</p>
          )
        ) : field.kind === "tags" ? (
          <div className="flex flex-wrap gap-1.5">
            {(Array.isArray(field.value) ? field.value : textFromValue(field.value).split(",").map((item) => item.trim()))
              .map((item, index) => textFromValue(item).trim())
              .filter(Boolean)
              .map((item, index) => (
                <span key={`${item}-${index}`} className="rounded-full bg-[#e8f5f0] px-3 py-0.5 text-xs font-semibold text-[#1f6a58]">{item}</span>
              ))}
          </div>
        ) : field.kind === "boolean" ? (
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${field.value === true || field.value === "true" ? "bg-[#e8f6ee] text-[#1f6a58]" : "bg-[#edf3f0] text-[#52736a]"}`}>
            {field.value === true || field.value === "true" ? "Yes" : "No"}
          </span>
        ) : field.kind === "faq" ? (
          <FaqValue value={field.value} />
        ) : (
          <p className="whitespace-pre-wrap break-words font-medium">{textFromValue(field.value)}</p>
        )}
      </div>
      <TrainingMediaModal media={activeMedia} onClose={closeMedia} />
    </div>
  );
}

/** Renders configured sections in their stored order using schema-aware field values. */
export function TrainingConfiguredValueView({ sections }: { sections: readonly TrainingConfiguredDisplaySection[] }) {
  if (!sections.length) return null;
  return (
    <div className="space-y-5">
      {sections.map((section) => (
        <section key={section.id} className="space-y-3">
          <h4 className="border-b border-[#edf3f0] pb-2 text-sm font-bold text-[#1f6a58]">{section.title}</h4>
          <div className="grid gap-5 sm:grid-cols-2">
            {section.fields.map((field) => (
              <TrainingConfiguredFieldValue key={field.id} field={field} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
