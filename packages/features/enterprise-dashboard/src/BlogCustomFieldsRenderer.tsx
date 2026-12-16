"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import {
  blogMediaUrls,
  isBlogAdminOnlyField,
  isBlogAdminOnlySection,
  isBlogSystemFieldKey,
  normalizeBlogFieldType,
  orderBlogFormSections,
  parseBlogFieldOptions,
  resolveBlogFieldHelpText,
  resolveBlogFieldPlaceholder,
  validateBlogFieldValue,
  type BlogCategory,
  type BlogCustomFieldValue,
  type BlogFormField,
  type BlogFormSection,
} from "@ihp/shared";

import { BlogCoverImageField } from "./BlogCoverImageField";
import { BlogMediaThumbnail } from "./BlogCoverImage";
import { RichTextEditor } from "./RichTextEditor";

interface BlogCustomFieldsRendererProps {
  readonly sections: BlogFormSection[];
  readonly customFields: Record<string, BlogCustomFieldValue>;
  readonly onChange: (key: string, value: BlogCustomFieldValue) => void;
  readonly onUploadMedia: (field: BlogFormField, files: FileList | null) => Promise<void>;
  readonly onRemoveMedia: (fieldKey: string, urlToRemove: string) => void;
  readonly uploadingKeys: ReadonlySet<string>;
  /** Submit-time errors keyed by field key, shown beside the matching control. */
  readonly submittedErrors?: Readonly<Record<string, string>>;
  readonly error?: string;
  readonly systemForm?: {
    type: "blog" | "news" | "both";
    title: string;
    summary: string;
    content: string;
    category: string;
    coverImageUrl: string;
    tags: string;
  };
  readonly onSystemFormChange?: (updated: Partial<{
    type: "blog" | "news" | "both";
    title: string;
    summary: string;
    content: string;
    category: string;
    coverImageUrl: string;
    tags: string;
  }>) => void;
  readonly coverPreviewUrl?: string | null;
  readonly onUploadCoverImage?: (file: File) => Promise<void>;
  readonly isCoverUploading?: boolean;
  readonly categories?: BlogCategory[];
  readonly linkedCategoryValue?: string | null;
  readonly matchedLinkedCat?: BlogCategory | null;
  readonly moduleTitle?: string;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-xl border border-[#d7e5df] bg-white px-3 py-2.5 text-sm text-[#06201c] focus:border-[#1f6a58] focus:outline-none disabled:bg-slate-50";
const ERROR_INPUT_CLASS =
  "mt-1.5 w-full rounded-xl border border-red-400 bg-red-50/30 px-3 py-2.5 text-sm text-[#06201c] focus:border-red-500 focus:outline-none";

function readValidationText(field: BlogFormField, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value: unknown = field.validation?.[key];
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function readValidationNumber(field: BlogFormField, ...keys: string[]): number | undefined {
  const raw = readValidationText(field, ...keys);
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function acceptedFileTypes(field: BlogFormField, isImage: boolean): string {
  const raw: unknown = field.validation?.allowed_file_types;
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  if (Array.isArray(raw) && raw.length > 0) return raw.map(String).filter(Boolean).join(",");
  return isImage ? "image/jpeg,image/png,image/webp,image/gif" : ".pdf,.doc,.docx,.zip";
}

function allowsMultiple(field: BlogFormField, isImage: boolean): boolean {
  const raw: unknown = field.validation?.multiple;
  if (typeof raw === "boolean") return raw;
  return isImage;
}

function textareaRows(value: string): number {
  return Math.min(10, Math.max(3, value.split("\n").length + 1));
}

function documentName(url: string): string {
  const path = url.split(/[?#]/, 1)[0] ?? url;
  const name = path.split("/").filter(Boolean).pop();
  if (!name) return url;
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** Authoring controls for every supported Blog & News custom field type. */
export function BlogCustomFieldsRenderer({
  sections,
  customFields,
  onChange,
  onUploadMedia,
  onRemoveMedia,
  uploadingKeys,
  submittedErrors,
  error,
  systemForm,
  onSystemFormChange,
  coverPreviewUrl,
  onUploadCoverImage,
  isCoverUploading,
  categories,
  linkedCategoryValue,
  matchedLinkedCat,
  moduleTitle,
}: BlogCustomFieldsRendererProps) {
  const [touchedKeys, setTouchedKeys] = useState<ReadonlySet<string>>(new Set());
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string>("");

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const markTouched = (key: string) => {
    setTouchedKeys((current) => new Set(current).add(key));
  };

  const commitTag = (field: BlogFormField, rawTag: string) => {
    const tag = rawTag.trim();
    const currentValues = blogMediaUrls(customFields[field.key]);
    if (!tag) return;
    if (!currentValues.some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase())) {
      onChange(field.key, [...currentValues, tag]);
    }
    setTagDrafts((current) => ({ ...current, [field.key]: "" }));
  };

  const rawSections = sections && sections.length > 0 ? sections : (systemForm ? [
    {
      id: "sec-default-core",
      title: "Main Article Details",
      description: "Required fields used on every Blog and News submission form.",
      order: 1,
      visible: true,
      fields: [
        { id: "fld-def-title", key: "title", label: "Title", type: "text", required: true, visible: true, order: 1 },
        { id: "fld-def-summary", key: "summary", label: "Summary", type: "textarea", required: false, visible: true, order: 2 },
        { id: "fld-def-cat", key: "category", label: "Category", type: "select", required: true, visible: true, order: 3 },
        { id: "fld-def-cover", key: "cover_image", label: "Cover image", type: "media_upload", required: true, visible: true, order: 4 },
        { id: "fld-def-content", key: "content", label: "Article content", type: "rich_text", required: true, visible: true, order: 5 },
        { id: "fld-def-tags", key: "tags", label: "Tags (comma separated)", type: "text", required: false, visible: true, order: 6 },
      ],
    }
  ] : []);

  const visibleSections = orderBlogFormSections(rawSections).filter((section) => section.visible !== false);

  const presentSystemKeys = new Set(
    visibleSections.flatMap((s) => s.fields ?? []).map((f) => f.key.trim().toLowerCase())
  );

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {visibleSections.map((section, sIndex) => {
        const configuredFields = (section.fields ?? []).filter((field) => {
          if (field.visible === false) return false;
          if (!systemForm && isBlogSystemFieldKey(field.key)) return false;
          if (systemForm && field.key.trim().toLowerCase() === "post_type") return false;
          return true;
        });

        const missingSystemFields: BlogFormField[] = [];
        if (sIndex === 0 && systemForm) {
          if (![...presentSystemKeys].some((k) => k === "title" || k === "post_title_slug")) {
            missingSystemFields.push({ id: "fld-def-title", key: "title", label: "Title", type: "text", required: true, visible: true, order: 1 });
          }
          if (![...presentSystemKeys].some((k) => k === "summary" || k === "excerpt" || k === "short_summary")) {
            missingSystemFields.push({ id: "fld-def-summary", key: "summary", label: "Summary", type: "textarea", required: false, visible: true, order: 2 });
          }
          if (![...presentSystemKeys].some((k) => k === "category" || k === "category_id")) {
            missingSystemFields.push({ id: "fld-def-category", key: "category", label: "Category", type: "select", required: true, visible: true, order: 3 });
          }
          if (![...presentSystemKeys].some((k) => k === "cover_image" || k === "cover_image_url" || k === "cover_image_file")) {
            missingSystemFields.push({ id: "fld-def-cover", key: "cover_image", label: "Cover image", type: "media_upload", required: true, visible: true, order: 4 });
          }
          if (![...presentSystemKeys].some((k) => k === "content" || k === "article_content")) {
            missingSystemFields.push({ id: "fld-def-content", key: "content", label: "Article content", type: "rich_text", required: true, visible: true, order: 5 });
          }
          if (![...presentSystemKeys].some((k) => k === "tags" || k === "article_tags")) {
            missingSystemFields.push({ id: "fld-def-tags", key: "tags", label: "Tags (comma separated)", type: "text", required: false, visible: true, order: 6 });
          }
        }

        const fields = [...configuredFields, ...missingSystemFields];
        if (fields.length === 0) return null;
        const isAdminOnly = isBlogAdminOnlySection(section);

        return (
          <div
            key={section.id}
            className={`rounded-2xl border p-4 ${isAdminOnly ? "border-purple-200 bg-purple-50/40" : "border-[#d7e5df] bg-[#fbfdfc]"}`}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#06201c]">{section.title}</h3>
                {section.description ? <p className="mt-0.5 text-xs text-[#52736a]">{section.description}</p> : null}
              </div>
              {isAdminOnly && (
                <span className="rounded-md bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                  Enterprise Admin Only
                </span>
              )}
            </div>

            <div className="space-y-4">
              {fields.map((field) => {
                const type = normalizeBlogFieldType(field.type);
                const isFieldAdminOnly = isBlogAdminOnlyField(section, field);
                const value = customFields[field.key];
                const validationError = touchedKeys.has(field.key)
                  ? validateBlogFieldValue(field, value)
                  : null;
                const fieldError = validationError ?? submittedErrors?.[field.key] ?? null;
                const inputClass = fieldError ? ERROR_INPUT_CLASS : INPUT_CLASS;
                const options = parseBlogFieldOptions(field.validation);
                const authoredPlaceholder = resolveBlogFieldPlaceholder(field);
                const authoredHelpText = resolveBlogFieldHelpText(field);
                const mediaUrls = blogMediaUrls(value);
                const selectedValues = blogMediaUrls(value);
                const isImage = type === "media_upload";
                const fieldErrorId = `${field.id}-error`;
                const describedBy = fieldError ? fieldErrorId : undefined;
                const uploadControl = (
                  <label className="w-fit cursor-pointer rounded-lg border border-[#d7e5df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition-colors hover:bg-[#f4faf7]">
                    {uploadingKeys.has(field.key) ? "Uploading..." : "Browse file"}
                    <input
                      type="file"
                      className="sr-only"
                      accept={acceptedFileTypes(field, isImage)}
                      multiple={allowsMultiple(field, isImage)}
                      onChange={(event) => {
                        markTouched(field.key);
                        void onUploadMedia(field, event.target.files);
                      }}
                    />
                  </label>
                );

                if (isBlogSystemFieldKey(field.key) && systemForm && onSystemFormChange) {
                  const sKey = field.key.trim().toLowerCase();
                  if (sKey === "title" || sKey === "post_title_slug") {
                    return (
                      <div key={field.id} className="block text-sm font-medium text-[#06201c]">
                        <label htmlFor={`field-${field.id}`} className="font-semibold">
                          {field.label || "Title"}
                          <span className="font-bold text-red-600"> *</span>
                        </label>
                        {authoredHelpText && <p className="mt-0.5 text-xs text-[#52736a]">{authoredHelpText}</p>}
                        <input
                          id={`field-${field.id}`}
                          value={systemForm.title}
                          onChange={(e) => onSystemFormChange({ title: e.target.value })}
                          maxLength={200}
                          className={inputClass}
                          placeholder={authoredPlaceholder || "Enter a clear post title"}
                        />
                      </div>
                    );
                  }
                  if (sKey === "summary" || sKey === "excerpt" || sKey === "short_summary") {
                    return (
                      <div key={field.id} className="block text-sm font-medium text-[#06201c]">
                        <label htmlFor={`field-${field.id}`} className="font-semibold">
                          {field.label || "Summary"}
                          {field.required && <span className="font-bold text-red-600"> *</span>}
                        </label>
                        {authoredHelpText && <p className="mt-0.5 text-xs text-[#52736a]">{authoredHelpText}</p>}
                        <textarea
                          id={`field-${field.id}`}
                          value={systemForm.summary}
                          onChange={(e) => onSystemFormChange({ summary: e.target.value })}
                          rows={3}
                          className={inputClass}
                          placeholder={authoredPlaceholder || "Briefly describe what readers will learn"}
                        />
                      </div>
                    );
                  }
                  if (sKey === "category" || sKey === "category_id") {
                    return (
                      <div key={field.id} className="block text-sm font-medium text-[#06201c]">
                        <label htmlFor={`field-${field.id}`} className="font-semibold">
                          {field.label || "Category"}
                          <span className="font-bold text-red-600"> *</span>
                        </label>
                        {authoredHelpText && <p className="mt-0.5 text-xs text-[#52736a]">{authoredHelpText}</p>}
                        <select
                          id={`field-${field.id}`}
                          value={systemForm.category}
                          onChange={(e) => onSystemFormChange({ category: e.target.value })}
                          className={inputClass}
                        >
                          <option value="">Select a category</option>
                          {linkedCategoryValue && matchedLinkedCat && (
                            <optgroup label={`Linked ${moduleTitle ?? "Item"} Category`}>
                              <option value={linkedCategoryValue}>
                                {matchedLinkedCat.name} (Recommended)
                              </option>
                            </optgroup>
                          )}
                          <optgroup label="Common Categories">
                            {(categories ?? []).map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                    );
                  }
                  if (sKey === "cover_image" || sKey === "cover_image_url" || sKey === "cover_image_file") {
                    return (
                      <div key={field.id} className="block text-sm font-medium text-[#06201c]">
                        <label className="font-semibold block mb-1">
                          {field.label || "Cover image"}
                          <span className="font-bold text-red-600"> *</span>
                        </label>
                        {authoredHelpText && <p className="mb-2 text-xs text-[#52736a]">{authoredHelpText}</p>}
                        <BlogCoverImageField
                          value={systemForm.coverImageUrl}
                          previewUrl={coverPreviewUrl}
                          isUploading={isCoverUploading ?? false}
                          onUpload={onUploadCoverImage ?? (async () => {})}
                          onRemove={() => onSystemFormChange({ coverImageUrl: "" })}
                        />
                      </div>
                    );
                  }
                  if (sKey === "content" || sKey === "article_content") {
                    return (
                      <div key={field.id} className="block text-sm font-medium text-[#06201c]">
                        <label className="font-semibold block mb-1">
                          {field.label || "Article content"}
                          <span className="font-bold text-red-600"> *</span>
                        </label>
                        {authoredHelpText && <p className="mb-2 text-xs text-[#52736a]">{authoredHelpText}</p>}
                        <RichTextEditor
                          value={systemForm.content}
                          onChange={(v) => onSystemFormChange({ content: v })}
                          placeholder={authoredPlaceholder || "Write the post content..."}
                          minHeightClass="min-h-[200px]"
                        />
                      </div>
                    );
                  }
                  if (sKey === "tags" || sKey === "article_tags") {
                    return (
                      <div key={field.id} className="block text-sm font-medium text-[#06201c]">
                        <label htmlFor={`field-${field.id}`} className="font-semibold">
                          {field.label || "Tags (comma separated)"}
                          {field.required && <span className="font-bold text-red-600"> *</span>}
                        </label>
                        {authoredHelpText && <p className="mt-0.5 text-xs text-[#52736a]">{authoredHelpText}</p>}
                        <input
                          id={`field-${field.id}`}
                          value={systemForm.tags}
                          onChange={(e) => onSystemFormChange({ tags: e.target.value })}
                          className={inputClass}
                          placeholder={authoredPlaceholder || "Separate tags with commas"}
                        />
                      </div>
                    );
                  }
                }

                return (
                  <div key={field.id} className="block text-sm font-medium text-[#06201c]">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor={`field-${field.id}`} className="font-semibold">
                        {field.label}
                        {field.required && <span className="font-bold text-red-600"> *</span>}
                      </label>
                      {isFieldAdminOnly && (
                        <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800">
                          Enterprise Admin Only
                        </span>
                      )}
                    </div>

                    {type === "rich_text" && (
                      <div onBlur={() => markTouched(field.key)}>
                        <RichTextEditor
                          value={typeof value === "string" ? value : ""}
                          onChange={(html) => {
                            markTouched(field.key);
                            onChange(field.key, html);
                          }}
                          placeholder={authoredPlaceholder || "Write formatted content..."}
                        />
                      </div>
                    )}

                    {type === "textarea" && (
                      <textarea
                        id={`field-${field.id}`}
                        rows={textareaRows(typeof value === "string" || typeof value === "number" ? String(value) : "")}
                        value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
                        onChange={(event) => {
                          markTouched(field.key);
                          onChange(field.key, event.target.value);
                        }}
                        onBlur={() => markTouched(field.key)}
                        className={inputClass}
                        placeholder={authoredPlaceholder || "Enter value"}
                        maxLength={readValidationNumber(field, "max_length", "maxLength")}
                        aria-describedby={describedBy}
                      />
                    )}

                    {(type === "text" || type === "email") && (
                      <input
                        id={`field-${field.id}`}
                        type={type === "email" ? "email" : "text"}
                        value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
                        onChange={(event) => {
                          markTouched(field.key);
                          onChange(field.key, event.target.value);
                        }}
                        onBlur={() => markTouched(field.key)}
                        className={inputClass}
                        placeholder={authoredPlaceholder || (type === "email" ? "name@example.com" : "Enter value")}
                        maxLength={readValidationNumber(field, "max_length", "maxLength")}
                        pattern={readValidationText(field, "pattern")}
                        aria-describedby={describedBy}
                      />
                    )}

                    {type === "select" && (
                      <select
                        id={`field-${field.id}`}
                        value={typeof value === "string" ? value : ""}
                        onChange={(event) => {
                          markTouched(field.key);
                          onChange(field.key, event.target.value);
                        }}
                        onBlur={() => markTouched(field.key)}
                        className={inputClass}
                        aria-describedby={describedBy}
                      >
                        <option value="">{authoredPlaceholder || "Select an option..."}</option>
                        {options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    )}

                    {type === "radio" && (
                      <div
                        id={`field-${field.id}`}
                        role="radiogroup"
                        aria-label={field.label}
                        aria-describedby={describedBy}
                        className="mt-1.5 space-y-2 rounded-xl border border-[#d7e5df] bg-white p-3"
                        onBlur={() => markTouched(field.key)}
                      >
                        {options.length === 0 && <p className="text-xs text-[#7f9d94]">No options configured for this field.</p>}
                        {options.map((option) => (
                          <label key={option.value} className="flex cursor-pointer items-center gap-2 text-sm font-normal">
                            <input
                              type="radio"
                              name={`radio-${field.id}`}
                              value={option.value}
                              checked={value === option.value}
                              onChange={() => {
                                markTouched(field.key);
                                onChange(field.key, option.value);
                              }}
                              className="h-4 w-4 accent-[#1f6a58]"
                            />
                            <span>{option.label}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {type === "checkbox" && (
                      <label className="mt-1.5 flex cursor-pointer items-center gap-2 rounded-xl border border-[#d7e5df] bg-white px-3 py-2.5 text-sm font-normal">
                        <input
                          id={`field-${field.id}`}
                          type="checkbox"
                          checked={value === true || value === "true"}
                          onChange={(event) => {
                            markTouched(field.key);
                            onChange(field.key, event.target.checked);
                          }}
                          className="h-4 w-4 accent-[#1f6a58]"
                          aria-describedby={describedBy}
                        />
                        <span>Enable {field.label.toLocaleLowerCase()}</span>
                      </label>
                    )}

                    {type === "multi_select" && (
                      <div
                        id={`field-${field.id}`}
                        className="mt-1.5 grid gap-2 rounded-xl border border-[#d7e5df] bg-white p-3 sm:grid-cols-2"
                        onBlur={() => markTouched(field.key)}
                      >
                        {options.length === 0 && <p className="text-xs text-[#7f9d94]">No options configured for this field.</p>}
                        {options.map((option) => (
                          <label key={option.value} className="flex cursor-pointer items-center gap-2 text-sm font-normal">
                            <input
                              type="checkbox"
                              checked={selectedValues.includes(option.value)}
                              onChange={(event) => {
                                markTouched(field.key);
                                const next = event.target.checked
                                  ? [...selectedValues, option.value]
                                  : selectedValues.filter((item) => item !== option.value);
                                onChange(field.key, next);
                              }}
                              className="h-4 w-4 accent-[#1f6a58]"
                            />
                            <span>{option.label}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {type === "number" && (
                      <input
                        id={`field-${field.id}`}
                        type="number"
                        value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
                        onChange={(event) => {
                          markTouched(field.key);
                          onChange(field.key, event.target.value);
                        }}
                        onBlur={() => markTouched(field.key)}
                        className={inputClass}
                        placeholder={authoredPlaceholder || "0"}
                        min={readValidationText(field, "min", "minimum")}
                        max={readValidationText(field, "max", "maximum")}
                        step={readValidationText(field, "step")}
                        aria-describedby={describedBy}
                      />
                    )}

                    {type === "date" && (
                      <input
                        id={`field-${field.id}`}
                        type="date"
                        value={typeof value === "string" ? value : ""}
                        onChange={(event) => {
                          markTouched(field.key);
                          onChange(field.key, event.target.value);
                        }}
                        onBlur={() => markTouched(field.key)}
                        className={inputClass}
                        min={readValidationText(field, "min", "minimum")}
                        max={readValidationText(field, "max", "maximum")}
                        aria-describedby={describedBy}
                      />
                    )}

                    {type === "time" && (
                      <input
                        id={`field-${field.id}`}
                        type="time"
                        value={typeof value === "string" ? value : ""}
                        onChange={(event) => {
                          markTouched(field.key);
                          onChange(field.key, event.target.value);
                        }}
                        onBlur={() => markTouched(field.key)}
                        className={inputClass}
                        min={readValidationText(field, "min", "minimum")}
                        max={readValidationText(field, "max", "maximum")}
                        step={readValidationText(field, "step")}
                        aria-describedby={describedBy}
                      />
                    )}

                    {type === "url" && (
                      <input
                        id={`field-${field.id}`}
                        type="url"
                        value={typeof value === "string" ? value : ""}
                        onChange={(event) => {
                          markTouched(field.key);
                          onChange(field.key, event.target.value);
                        }}
                        onBlur={() => markTouched(field.key)}
                        className={inputClass}
                        placeholder={authoredPlaceholder || "https://example.com"}
                        pattern={readValidationText(field, "pattern")}
                        aria-describedby={describedBy}
                      />
                    )}

                    {type === "tags" && (
                      <div className="mt-1.5 rounded-xl border border-[#d7e5df] bg-white p-2.5">
                        {selectedValues.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {selectedValues.map((tag) => (
                              <span
                                key={tag}
                                className="inline-flex items-center gap-1 rounded-full bg-[#e8f6ee] px-2 py-1 text-xs font-semibold text-[#175245]"
                              >
                                {tag}
                                <button
                                  type="button"
                                  onClick={() => {
                                    markTouched(field.key);
                                    onChange(field.key, selectedValues.filter((item) => item !== tag));
                                  }}
                                  aria-label={`Remove ${tag}`}
                                  className="font-bold text-red-600 hover:text-red-800"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <input
                          id={`field-${field.id}`}
                          type="text"
                          value={tagDrafts[field.key] ?? ""}
                          onChange={(event) => {
                            const draft = event.target.value;
                            if (draft.endsWith(",")) {
                              markTouched(field.key);
                              commitTag(field, draft.slice(0, -1));
                              return;
                            }
                            setTagDrafts((current) => ({ ...current, [field.key]: draft }));
                          }}
                          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                            if (event.key === "Enter" || event.key === ",") {
                              event.preventDefault();
                              markTouched(field.key);
                              commitTag(field, (tagDrafts[field.key] ?? "") + (event.key === "," ? "," : ""));
                            }
                            if (event.key === "Backspace" && !(tagDrafts[field.key] ?? "") && selectedValues.length > 0) {
                              onChange(field.key, selectedValues.slice(0, -1));
                            }
                          }}
                          onBlur={() => {
                            markTouched(field.key);
                            commitTag(field, tagDrafts[field.key] ?? "");
                          }}
                          className="w-full border-0 bg-transparent text-sm text-[#06201c] outline-none placeholder:text-[#7f9d94]"
                          placeholder={authoredPlaceholder || "Type a tag and press Enter"}
                          aria-describedby={describedBy}
                        />
                      </div>
                    )}

                    {isImage && (
                      <div className="mt-1.5 flex flex-col gap-2 rounded-xl border border-dashed border-[#b6dfce] bg-[#f8fafc] p-3">
                        {uploadControl}
                        {mediaUrls.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-3">
                            {mediaUrls.map((url) => (
                              <BlogMediaThumbnail
                                key={url}
                                url={url}
                                alt={field.label}
                                onRemove={() => onRemoveMedia(field.key, url)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {type === "file_upload" && (
                      <div className="mt-1.5 flex flex-col gap-2 rounded-xl border border-dashed border-[#b6dfce] bg-[#f8fafc] p-3">
                        {uploadControl}
                        {mediaUrls.length > 0 && (
                          <div className="mt-1 space-y-2">
                            {mediaUrls.map((url) => (
                              <div key={url} className="flex items-center justify-between gap-2 rounded-lg border border-[#d7e5df] bg-white px-3 py-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="rounded bg-[#e8f6ee] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#1f6a58]">DOC</span>
                                  <span className="truncate text-xs text-[#06201c]">{documentName(url)}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    fetch(url, { credentials: "include" })
                                      .then((response) => response.blob())
                                      .then((blob) => {
                                        const objectUrl = URL.createObjectURL(blob);
                                        setPreviewName(documentName(url));
                                        setPreviewUrl(objectUrl);
                                      })
                                      .catch(() => window.open(url, "_blank", "noopener,noreferrer"));
                                  }}
                                  className="rounded-lg border border-[#dfe9e4] px-2 py-1 text-xs font-semibold text-[#1f6a58] hover:bg-[#f1f6f3]"
                                >
                                  Preview
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRemoveMedia(field.key, url)}
                                  aria-label={`Remove ${field.label}`}
                                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-sm font-bold text-red-600 hover:bg-red-50"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {authoredHelpText && <p className="mt-1 text-xs text-[#52736a]">{authoredHelpText}</p>}
                    {fieldError && (
                      <p id={fieldErrorId} role="alert" className="mt-1 text-xs font-semibold text-red-600">
                        {fieldError}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {previewUrl && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dfe9e4] pb-3">
              <h3 className="text-sm font-bold text-[#06201c]">{previewName}</h3>
              <button type="button" onClick={() => { if (previewUrl) URL.revokeObjectURL(previewUrl); setPreviewUrl(null); setPreviewName(""); }} className="text-[#52736a] hover:text-[#06201c]">✕</button>
            </div>
            <iframe src={previewUrl} title={previewName} className="mt-3 h-[70vh] w-full rounded-xl border border-[#dfe9e4]" />
          </div>
        </div>
      )}
    </div>
  );
}
