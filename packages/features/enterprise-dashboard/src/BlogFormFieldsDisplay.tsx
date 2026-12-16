"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  blogDocumentFileName,
  blogMediaUrls,
  filterBlogFormSectionsForAudience,
  formatBlogFieldValue,
  isBlogAdminOnlyField,
  isBlogAdminOnlySection,
  isBlogSystemFieldKey,
  normalizeBlogFieldType,
  parseBlogFieldOptions,
  resolveBlogDetailSections,
  resolveBlogFieldHelpText,
  safeBlogExternalUrl,
  type BlogCustomFieldValue,
  type BlogFieldAudience,
  type BlogFormField,
  type BlogFormSection,
} from "@ihp/shared";

import { SafeRichText } from "./SafeRichText";

export interface BlogFormFieldsDisplayProps {
  /** Active form sections; configured order is applied before rendering. */
  readonly sections: readonly BlogFormSection[] | null | undefined;
  /** Submitted custom-field values keyed by declared field key. */
  readonly values: Record<string, BlogCustomFieldValue>;
  /** Browser locale used for Intl date, time, and number formatting. */
  readonly locale?: string;
  /** Extra class applied to the outer container. */
  readonly className?: string;
  /** Maps a stored asset URL to a route the current app is allowed to load. */
  readonly resolveMediaUrl?: (url: string) => string;
  /** Optional custom image renderer for signed or proxied thumbnails. */
  readonly renderImage?: (url: string, label: string) => ReactNode;
  /** Hides the admin-only badge while still allowing administrators to read the value. */
  readonly showVisibilityBadges?: boolean;
  /** Customer previews omit admin-only sections and fields; administrators see both. */
  readonly audience?: BlogFieldAudience;
}

function isEmptyValue(value: BlogCustomFieldValue | undefined): boolean {
  return (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0)
  );
}

/** Formatted, read-only rendering of every configured Blog & News custom field type. */
export function BlogFormFieldsDisplay({
  sections,
  values,
  locale,
  className = "",
  resolveMediaUrl,
  renderImage,
  showVisibilityBadges = true,
  audience = "admin",
}: BlogFormFieldsDisplayProps) {
  const visibleSections = filterBlogFormSectionsForAudience(sections, audience);
  const orderedSections =
    audience === "admin" ? resolveBlogDetailSections(visibleSections, values) : visibleSections;

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string>("");

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handlePreview = async (url: string, name: string) => {
    const resolved = resolveMediaUrl?.(url) ?? safeBlogExternalUrl(url) ?? url;
    try {
      const response = await fetch(resolved, { credentials: "include" });
      if (!response.ok) throw new Error("Unable to load preview");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      setPreviewName(name);
      setPreviewUrl(objectUrl);
    } catch {
      window.open(resolved, "_blank", "noopener,noreferrer");
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewName("");
  };

  return (
    <div className={`space-y-5 ${className}`}>
      {orderedSections.map((section) => {
        const fields = (section.fields ?? []).filter(
          (field) =>
            field.visible !== false &&
            !isBlogSystemFieldKey(field.key) &&
            !isEmptyValue(values[field.key]),
        );
        if (fields.length === 0) return null;
        const adminOnly = isBlogAdminOnlySection(section);

        return (
          <section key={section.id}>
            <div className="flex items-center justify-between gap-3">
              {section.title && <h3 className="text-sm font-bold text-[#06201c]">{section.title}</h3>}
              {showVisibilityBadges && audience === "admin" && adminOnly && (
                <span className="rounded-md bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                  Enterprise Admin Only
                </span>
              )}
            </div>
            {section.description && <p className="mt-1 text-xs text-[#52736a]">{section.description}</p>}
            <div className="mt-3 space-y-3">
              {fields.map((field) => {
                const value = values[field.key];
                const type = normalizeBlogFieldType(field.type);
                const fieldAdminOnly = isBlogAdminOnlyField(section, field);
                const authoredHelpText = resolveBlogFieldHelpText(field);
                const formatted = formatBlogFieldValue(value, field, { locale });
                const mediaUrlsValue = blogMediaUrls(value);

                return (
                  <div key={field.key} className="rounded-xl border border-[#edf3f0] bg-[#f8fbf9] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-semibold text-[#175245]">{field.label}</h4>
                      {showVisibilityBadges && audience === "admin" && fieldAdminOnly && (
                        <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800">
                          Enterprise Admin Only
                        </span>
                      )}
                    </div>
                    {authoredHelpText && <p className="mt-1 text-xs text-[#52736a]">{authoredHelpText}</p>}

                    {type === "rich_text" && (
                      <SafeRichText
                        html={typeof value === "string" ? value : formatted}
                        className="prose prose-sm mt-3 max-w-none leading-7 text-[#35544b]"
                        fallback="—"
                      />
                    )}

                    {type === "media_upload" && (
                      <div className="mt-3 flex flex-wrap gap-3">
                        {mediaUrlsValue.map((url) =>
                          renderImage ? (
                            <div key={url}>{renderImage(url, field.label)}</div>
                          ) : (
                            <img
                              key={url}
                              src={resolveMediaUrl?.(url) ?? url}
                              alt={field.label}
                              loading="lazy"
                              className="h-24 w-24 rounded-lg border border-[#d7e5df] object-cover"
                            />
                          ),
                        )}
                      </div>
                    )}

                    {type === "file_upload" && (
                      <div className="mt-3 space-y-2">
                        {mediaUrlsValue.map((url) => {
                          const href = resolveMediaUrl?.(url) ?? safeBlogExternalUrl(url);
                          return (
                            <div key={url} className="flex items-center gap-2 rounded-lg border border-[#d7e5df] bg-white px-3 py-2">
                              <span className="rounded bg-[#e8f6ee] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#1f6a58]">DOC</span>
                              {href ? (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download={blogDocumentFileName(url)}
                                  className="truncate text-sm font-semibold text-[#1f6a58] hover:underline"
                                >
                                  {blogDocumentFileName(url)}
                                </a>
                              ) : (
                                <span className="truncate text-sm text-[#35544b]">{blogDocumentFileName(url)}</span>
                              )}
                              <button
                                type="button"
                                onClick={() => void handlePreview(url, blogDocumentFileName(url))}
                                className="ml-auto rounded-lg border border-[#dfe9e4] px-2 py-1 text-xs font-semibold text-[#1f6a58] hover:bg-[#f1f6f3]"
                              >
                                Preview
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {type === "url" && (
                      <p className="mt-3 text-sm">
                        {safeBlogExternalUrl(value) ? (
                          <a
                            href={safeBlogExternalUrl(value) ?? "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="break-all font-semibold text-[#1f6a58] hover:underline"
                          >
                            {formatted}
                          </a>
                        ) : (
                          <span className="text-amber-700">{formatted} (link unavailable)</span>
                        )}
                      </p>
                    )}

                    {(type === "multi_select" || type === "tags") && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {mediaUrlsValue.map((item) => {
                          const option = parseBlogFieldOptions(field.validation).find((entry) => entry.value === item);
                          return (
                            <span
                              key={item}
                              className="rounded-full border border-[#b6dfce] bg-[#e8f6ee] px-2.5 py-1 text-xs font-semibold text-[#175245]"
                            >
                              {option?.label ?? item}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {!["rich_text", "media_upload", "file_upload", "url", "multi_select", "tags"].includes(type) && (
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#35544b]">{formatted}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {previewUrl && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dfe9e4] pb-3">
              <h3 className="text-sm font-bold text-[#06201c]">{previewName}</h3>
              <button type="button" onClick={closePreview} className="text-[#52736a] hover:text-[#06201c]">✕</button>
            </div>
            <iframe src={previewUrl} title={previewName} className="mt-3 h-[70vh] w-full rounded-xl border border-[#dfe9e4]" />
          </div>
        </div>
      )}
    </div>
  );
}

/** Re-export keeps the field shape available to consumers that only import this component. */
export type { BlogFormField };
