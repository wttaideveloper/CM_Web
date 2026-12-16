"use client";

import { useEffect, useState } from "react";
import type { BlogForm, BlogCategory, BlogFormField, BlogCustomFieldValue, BlogPostFields, BlogLinkedEntity, BlogModuleKey } from "@ihp/shared";
import { BlogCustomFieldsRenderer } from "./BlogCustomFieldsRenderer";
import { BlogPostReaderPreviewContent } from "./BlogPostReaderPreviewModal";
import { findLinkedBlogCategory, isUuid, resolveLinkedCategoryId } from "./blog-authoring-utils";

type PostType = "blog" | "news" | "both";
type PostStatus = "draft" | "pending_review" | "changes_requested" | "rejected" | "published" | "unpublished";

export type Post = BlogPostFields & {
  id: string;
  status: PostStatus;
  createdAt: string;
  updatedAt: string;
  author: string;
  enterprise: string;
  pinned: boolean;
  feedback?: string;
  liveVersion?: BlogPostFields;
  enterpriseId: string | null;
  tenantId: string | null;
  version?: number;
  module?: BlogModuleKey | null;
  linkedEntity?: BlogLinkedEntity | null;
};

interface AuthoringContext {
  module: "events" | "trainings" | "products" | "services";
  entityId: string;
  entityTitle: string;
  entityCategory?: string | null;
}

interface BlogAuthoringDrawerProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly editing: Post | null;
  readonly form: {
    type: "blog" | "news" | "both";
    title: string;
    summary: string;
    content: string;
    category: string;
    coverImageUrl: string;
    tags: string;
  };
  /** Local Data URL of the cover being uploaded, shown until the hosted asset is saved. */
  readonly coverPreviewUrl?: string | null;
  readonly onFormChange: (updated: Partial<BlogAuthoringDrawerProps["form"]>) => void;
  readonly activeForm: BlogForm | null;
  readonly activeFormLoading: boolean;
  readonly activeFormError?: string;
  readonly authoringContext: AuthoringContext | null;
  readonly categories: BlogCategory[];
  readonly customFields: Record<string, BlogCustomFieldValue>;
  readonly onCustomFieldChange: (key: string, value: BlogCustomFieldValue) => void;
  readonly onUploadMedia: (field: BlogFormField, files: FileList | null) => Promise<void>;
  readonly onRemoveMedia: (fieldKey: string, urlToRemove: string) => void;
  readonly uploadingKeys: Set<string>;
  readonly onUploadCoverImage: (file: File) => Promise<void>;
  readonly isCoverUploading: boolean;
  readonly onSave: (submitForReview: boolean) => Promise<void>;
  readonly onOpenPreview: () => void;
  readonly isSaving: boolean;
  readonly error: string;
}

export function BlogAuthoringDrawer({
  isOpen,
  onClose,
  editing,
  form,
  coverPreviewUrl,
  onFormChange,
  activeForm,
  activeFormLoading,
  activeFormError,
  authoringContext,
  categories,
  customFields,
  onCustomFieldChange,
  onUploadMedia,
  onRemoveMedia,
  uploadingKeys,
  onUploadCoverImage,
  isCoverUploading,
  onSave,
  onOpenPreview,
  isSaving,
  error,
}: BlogAuthoringDrawerProps) {
  const moduleTitle = authoringContext?.module
    ? authoringContext.module.slice(0, 1).toUpperCase() + authoringContext.module.slice(1).replace(/s$/, "")
    : "Item";

  const matchedLinkedCat = findLinkedBlogCategory(authoringContext?.entityCategory, categories);
  // Never preselect a raw category label: only a real Blog category UUID is valid for the API.
  const linkedCategoryValue = resolveLinkedCategoryId(authoringContext?.entityCategory, categories);

  const [livePreviewDevice, setLivePreviewDevice] = useState<"mobile" | "desktop">("mobile");

  useEffect(() => {
    if (!editing && isOpen && isUuid(linkedCategoryValue) && !form.category) {
      onFormChange({ category: linkedCategoryValue });
    }
  }, [editing, isOpen, linkedCategoryValue, form.category, onFormChange]);

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#06201c]/35 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label={editing ? "Edit post" : "Create post"} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="flex h-full w-full max-w-6xl flex-col bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b border-[#edf3f0] p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7f9d94]">{editing ? "Edit post" : "New post"}</p>
            <h2 className="mt-1 text-xl font-bold text-[#06201c]">
              {editing?.status === "changes_requested" || editing?.status === "rejected" ? "Edit and resubmit your post" : editing ? "Update your post" : "Create a Blog or News post"}
            </h2>
            {authoringContext && (
              <div className="mt-3 rounded-xl border border-[#b6dfce] bg-[#eff8f3] px-3.5 py-3 text-sm text-[#175245]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#52736a]">Linked content</span>
                  <span className="rounded-full border border-[#b6dfce] bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-[#1f6a58]">
                    {authoringContext.module}
                  </span>
                </div>
                <p className="mt-1 font-semibold text-[#06201c]">{authoringContext.entityTitle}</p>
                <p className="mt-0.5 text-xs text-[#52736a]">
                  {editing
                    ? "This article is associated with this listing."
                    : "This article will remain associated with this item after submission."}
                </p>
              </div>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg px-3 py-2 text-[#52736a] hover:bg-[#f4faf7]">Close</button>
        </header>
        <div className="flex flex-1 overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {editing?.feedback && (editing.status === "changes_requested" || editing.status === "rejected") && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">Reviewer feedback</p>
              <p className="mt-1 whitespace-pre-wrap">{editing.feedback}</p>
            </div>
          )}
          <label className="block text-sm font-medium text-[#06201c]">
            Post type
            <select value={form.type} disabled={Boolean(editing)} onChange={(e) => onFormChange({ type: e.target.value as "blog" | "news" | "both" })} className="mt-2 w-full rounded-xl border border-[#d7e5df] bg-white px-3 py-3 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed">
              <option value="blog">Blog</option>
              <option value="news">News</option>
              <option value="both">Blog &amp; News</option>
            </select>
          </label>
          <div className="mt-3">
            {activeFormLoading ? (
              <div className="flex items-center gap-2 rounded-xl border border-[#d7e5df] bg-[#f8fafc] px-4 py-2.5 text-xs text-[#52736a] animate-pulse">
                <span className="inline-block h-2 w-2 rounded-full bg-[#1f6a58] animate-ping" />
                Loading active form configuration for {form.type === "both" ? "Blog & News" : form.type === "news" ? "News" : "Blog"}…
              </div>
            ) : activeForm ? (
              <div className="flex items-center justify-between rounded-xl border border-[#b6dfce] bg-[#eff8f3] px-4 py-2.5 text-xs text-[#175245]">
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 rounded-full bg-[#1f6a58]" />
                  <span className="font-semibold">Active Form: {activeForm.name} (v{activeForm.version})</span>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1f6a58] border border-[#b6dfce]">
                  {activeForm.scope === "global" ? "Global Scope" : "Assigned Scope"}
                </span>
              </div>
            ) : (
              <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                ⚠️ No active form configuration found for {form.type === "both" ? "Blog & News" : form.type === "news" ? "News" : "Blog"}. Please contact your platform administrator.
              </div>
            )}
          </div>
          {activeFormError && (
            <div role="alert" className="mt-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{activeFormError}</div>
          )}
          <BlogCustomFieldsRenderer
            sections={activeForm?.sections ?? []}
            customFields={customFields}
            onChange={onCustomFieldChange}
            onUploadMedia={onUploadMedia}
            onRemoveMedia={onRemoveMedia}
            uploadingKeys={uploadingKeys}
            systemForm={form}
            onSystemFormChange={onFormChange}
            coverPreviewUrl={coverPreviewUrl}
            onUploadCoverImage={onUploadCoverImage}
            isCoverUploading={isCoverUploading}
            categories={categories}
            linkedCategoryValue={linkedCategoryValue}
            matchedLinkedCat={matchedLinkedCat}
            moduleTitle={moduleTitle}
          />
          </div>
          <aside className="hidden lg:flex lg:w-[430px] xl:w-[480px] flex-col border-l border-[#edf3f0] bg-[#f8fbf9]">
            <div className="flex items-center justify-between border-b border-[#edf3f0] bg-white px-4 py-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#175245]">Live Reader Preview</p>
                <p className="text-[11px] text-[#52736a]">Admin-only fields are hidden</p>
              </div>
              <div className="flex items-center rounded-lg bg-[#f4faf7] p-0.5 text-[11px] font-semibold">
                <button type="button" onClick={() => setLivePreviewDevice("mobile")} className={`rounded-md px-2 py-1 transition-colors ${livePreviewDevice === "mobile" ? "bg-white text-[#06201c] shadow-xs" : "text-[#52736a] hover:text-[#06201c]"}`}>Mobile</button>
                <button type="button" onClick={() => setLivePreviewDevice("desktop")} className={`rounded-md px-2 py-1 transition-colors ${livePreviewDevice === "desktop" ? "bg-white text-[#06201c] shadow-xs" : "text-[#52736a] hover:text-[#06201c]"}`}>Web</button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <BlogPostReaderPreviewContent
                form={form}
                activeForm={activeForm}
                customFields={customFields}
                categories={categories}
                coverPreviewUrl={coverPreviewUrl}
                previewDevice={livePreviewDevice}
              />
            </div>
          </aside>
        </div>
        <footer className="flex flex-wrap justify-between gap-3 border-t border-[#edf3f0] p-5">
          <button type="button" onClick={onOpenPreview} className="rounded-xl border border-[#d7e5df] px-4 py-2.5 text-sm font-semibold hover:bg-[#f8fafc]">Preview</button>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => void onSave(false)} disabled={isSaving || isCoverUploading} className="rounded-xl border border-[#d7e5df] px-4 py-2.5 text-sm font-semibold hover:bg-[#f8fafc] disabled:opacity-50">Save draft</button>
            <button type="button" onClick={() => void onSave(true)} disabled={isSaving || isCoverUploading || activeFormLoading || !activeForm} className="rounded-xl bg-[#1f6a58] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#175245] disabled:opacity-50">Submit for review</button>
          </div>
        </footer>
      </section>
    </div>
  );
}