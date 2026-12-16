"use client";

import { useState } from "react";
import {
  blogDocumentFileName,
  blogMediaUrls,
  formatBlogFieldValue,
  isBlogAdminOnlyField,
  isBlogAdminOnlySection,
  isBlogSystemFieldKey,
  normalizeBlogFieldType,
  orderBlogFormSections,
  parseBlogFieldOptions,
  safeBlogExternalUrl,
  type BlogForm,
  type BlogCategory,
  type BlogCustomFieldValue,
  type BlogFormField,
} from "@ihp/shared";
import { BlogCoverImage, BlogMediaThumbnail } from "./BlogCoverImage";
import { resolveBlogCoverImageUrl } from "./blog-authoring-utils";
import { SafeRichText } from "./SafeRichText";

interface BlogPostReaderPreviewModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly form: {
    type: "blog" | "news" | "both";
    title: string;
    summary: string;
    content: string;
    category: string;
    coverImageUrl: string;
    tags: string;
  };
  readonly activeForm: BlogForm | null;
  readonly customFields: Record<string, BlogCustomFieldValue>;
  readonly categories: BlogCategory[];
  readonly coverPreviewUrl?: string | null;
}

function postTypeLabel(value: "blog" | "news" | "both"): string {
  return value === "both" ? "Blog & News" : value === "blog" ? "Blog" : "News";
}

function CoverImageHero({ src, alt, type, previewUrl }: { src: string; alt: string; type: "blog" | "news" | "both"; previewUrl?: string | null }) {
  return (
    <div className="relative mb-6 h-64 w-full overflow-hidden rounded-2xl bg-[#edf3f0]">
      <BlogCoverImage imageUrl={src} previewUrl={previewUrl} title={alt} type={type} status="draft" />
    </div>
  );
}

function visibleCustomFields(activeForm: BlogForm | null, customFields: Record<string, BlogCustomFieldValue>) {
  return orderBlogFormSections(activeForm?.sections ?? [])
    .filter((s) => s.visible !== false && !isBlogAdminOnlySection(s))
    .flatMap((s) =>
      s.fields.filter(
        (f) =>
          f.visible !== false &&
          !isBlogAdminOnlyField(s, f) &&
          !isBlogSystemFieldKey(f.key) &&
          customFields[f.key] !== undefined &&
          customFields[f.key] !== "" &&
          customFields[f.key] !== null,
      ),
    );
}

export function BlogPostReaderPreviewContent({
  form,
  activeForm,
  customFields,
  categories,
  coverPreviewUrl,
  previewDevice,
}: Omit<BlogPostReaderPreviewModalProps, "isOpen" | "onClose"> & { readonly previewDevice: "mobile" | "desktop" }) {
  const categoryName = categories.find((c) => c.id === form.category)?.name ?? form.category ?? "General";
  const fields = visibleCustomFields(activeForm, customFields);

  const renderField = (field: BlogFormField, val: BlogCustomFieldValue | undefined, desktop: boolean) => {
    const type = normalizeBlogFieldType(field.type);
    const formatted = formatBlogFieldValue(val, field);
    const mediaUrls = blogMediaUrls(val);
    const labelClass = desktop
      ? "block text-xs font-bold uppercase tracking-wider text-[#175245]"
      : "text-[10px] font-bold uppercase tracking-wider text-[#1f6a58]";
    const containerClass = desktop
      ? "sm:col-span-2 rounded-xl border border-[#d7e5df] bg-[#f8fafc] p-4"
      : "rounded-xl border border-[#e1ebe6] bg-[#f8fafc]/60 p-2.5";

    return (
      <div key={field.id} className={containerClass}>
        <span className={labelClass}>{field.label}</span>

        {type === "rich_text" && (
          <SafeRichText
            html={typeof val === "string" ? val : formatted}
            className={desktop ? "prose prose-sm mt-2 max-w-none text-sm leading-7 text-[#52736a]" : "prose prose-sm mt-1 max-w-none text-xs leading-relaxed text-[#52736a]"}
            fallback="—"
          />
        )}

        {type === "media_upload" && (
          <div className="mt-2 flex flex-wrap gap-2">
            {mediaUrls.map((url) => (
              <BlogMediaThumbnail
                key={url}
                url={url}
                alt={field.label}
                className={desktop ? "h-20 w-20 rounded-lg border border-[#d7e5df] object-cover" : "h-16 w-16 rounded-lg border border-[#e1ebe6] object-cover"}
                status="draft"
              />
            ))}
          </div>
        )}

        {type === "file_upload" && (
          <div className="mt-2 space-y-2">
            {mediaUrls.map((url) => {
              const href = safeBlogExternalUrl(resolveBlogCoverImageUrl(url));
              const fileName = blogDocumentFileName(url);
              return href ? (
                <a
                  key={url}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={fileName}
                  className="flex items-center gap-2 rounded-lg border border-[#d7e5df] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1f6a58] hover:underline"
                >
                  <span className="rounded bg-[#e8f6ee] px-1.5 py-0.5 text-[10px] font-bold uppercase">DOC</span>
                  <span className="truncate">{fileName}</span>
                </a>
              ) : (
                <span key={url} className="block truncate text-xs text-[#52736a]">{fileName}</span>
              );
            })}
          </div>
        )}

        {type === "url" && (
          <p className="mt-1 text-xs">
            {safeBlogExternalUrl(val) ? (
              <a
                href={safeBlogExternalUrl(val) ?? "#"}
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
          <div className="mt-2 flex flex-wrap gap-1.5">
            {mediaUrls.map((item) => {
              const option = parseBlogFieldOptions(field.validation).find((entry) => entry.value === item);
              return (
                <span
                  key={item}
                  className="rounded-full border border-[#b6dfce] bg-[#e8f6ee] px-2 py-0.5 text-[11px] font-semibold text-[#175245]"
                >
                  {option?.label ?? item}
                </span>
              );
            })}
          </div>
        )}

        {!["rich_text", "media_upload", "file_upload", "multi_select", "tags"].includes(type) && (
          <p className={desktop ? "mt-2 whitespace-pre-wrap text-sm leading-6 text-[#52736a]" : "mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#52736a]"}>
            {formatted}
          </p>
        )}
      </div>
    );
  };

  return (
    <>
      {previewDevice === "mobile" && (
        <div className="w-full max-w-[375px] mx-auto max-h-[70vh] rounded-[32px] border-4 border-[#06201c] bg-white shadow-xl p-4 overflow-y-auto flex flex-col gap-3">
          <div className="flex items-center justify-between px-1 text-[10px] font-semibold text-[#52736a] border-b border-[#edf3f0] pb-1.5">
            <span>9:41</span><div className="w-12 h-2.5 bg-[#06201c] rounded-full" /><span>5G</span>
          </div>
          <div>
            <span className="rounded-full bg-[#e8f6ee] px-2 py-0.5 text-[10px] font-bold uppercase text-[#1f6a58]">{postTypeLabel(form.type)}</span>
            <h1 className="mt-1.5 text-base font-bold text-[#06201c] leading-snug">{form.title || "Post title preview"}</h1>
            <p className="mt-1 text-xs text-[#52736a]">{categoryName}</p>
          </div>
          <CoverImageHero src={form.coverImageUrl} alt={form.title || "Post cover preview"} type={form.type} previewUrl={coverPreviewUrl} />
          {form.summary && <p className="text-xs text-[#52736a] italic border-l-2 border-[#1f6a58] pl-2">{form.summary}</p>}
          <SafeRichText
            html={form.content || "<p>Post content preview</p>"}
            className="prose prose-sm max-w-none text-xs leading-relaxed text-[#52736a] [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
            fallback="Post content preview"
          />
          <div className="flex flex-col gap-2">{fields.map((f) => renderField(f, customFields[f.key], false))}</div>
        </div>
      )}

      {previewDevice === "desktop" && (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7f9d94]">{postTypeLabel(form.type)}</p>
            <h2 className="mt-1 text-2xl font-bold text-[#06201c]">{form.title || "Post title preview"}</h2>
            <p className="mt-2 text-sm text-[#52736a]">{categoryName}</p>
          </div>
          <CoverImageHero src={form.coverImageUrl} alt={form.title || "Post cover preview"} type={form.type} previewUrl={coverPreviewUrl} />
          {form.summary && <p className="whitespace-pre-wrap text-sm leading-6 text-[#52736a] italic border-l-3 border-[#1f6a58] pl-3">{form.summary}</p>}
          <SafeRichText
            html={form.content || "<p>Post content preview</p>"}
            className="prose prose-sm max-w-none text-sm leading-7 text-[#52736a] [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
            fallback="Post content preview"
          />
          <div className="flex flex-col gap-3 pt-3 border-t border-[#edf3f0]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#175245]">Additional Information</span>
              <span className="text-xs text-[#1f6a58] bg-[#e8f6ee] px-2 py-0.5 rounded-full font-medium border border-[#a3d7c3]">Approved Display Layout</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{fields.map((f) => renderField(f, customFields[f.key], true))}</div>
          </div>
        </div>
      )}
    </>
  );
}

export function BlogPostReaderPreviewModal({ isOpen, onClose, form, activeForm, customFields, categories, coverPreviewUrl }: BlogPostReaderPreviewModalProps) {
  const [previewDevice, setPreviewDevice] = useState<"mobile" | "desktop">("mobile");
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06201c]/45 p-4 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Post preview" onClick={onClose}>
      <section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl flex flex-col gap-4" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-[#edf3f0] pb-3">
          <div>
            <h2 className="text-xl font-bold text-[#06201c]">Article Preview</h2>
            <p className="text-xs text-[#52736a] mt-0.5">Live preview of the published article layout. Enterprise Admin Only fields are not shown.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg bg-[#f4faf7] p-0.5 text-xs font-semibold">
              <button type="button" onClick={() => setPreviewDevice("mobile")} className={`rounded-md px-2.5 py-1 transition-colors ${previewDevice === "mobile" ? "bg-white text-[#06201c] shadow-xs" : "text-[#52736a] hover:text-[#06201c]"}`}>Customer Mobile</button>
              <button type="button" onClick={() => setPreviewDevice("desktop")} className={`rounded-md px-2.5 py-1 transition-colors ${previewDevice === "desktop" ? "bg-white text-[#06201c] shadow-xs" : "text-[#52736a] hover:text-[#06201c]"}`}>Customer Web</button>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold hover:bg-[#f8fafc]">Close</button>
          </div>
        </div>

        <div className="rounded-xl bg-[#eff8f3] border border-[#b6dfce] p-2.5 text-xs text-[#175245] flex items-center justify-between">
          <span className="font-medium">Public Reader View: Only approved public article content is rendered below.</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#1f6a58] bg-white px-2 py-0.5 rounded border border-[#b6dfce]">Admin-Only Hidden</span>
        </div>

        <BlogPostReaderPreviewContent
          form={form}
          activeForm={activeForm}
          customFields={customFields}
          categories={categories}
          coverPreviewUrl={coverPreviewUrl}
          previewDevice={previewDevice}
        />
      </section>
    </div>
  );
}