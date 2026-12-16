"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCurrentEnterprise } from "@ihp/enterprise-runtime";
import { useAuth } from "@ihp/auth";
import { BlogConfirmationModal } from "./BlogConfirmationModal";
import { canManageEnterpriseArticles } from "./article-permissions";
import { BlogCoverImageField } from "./BlogCoverImageField";
import { BlogCustomFieldsRenderer } from "./BlogCustomFieldsRenderer";
import { BlogFormFieldsDisplay } from "./BlogFormFieldsDisplay";
import { RichTextEditor } from "./RichTextEditor";
import { SafeRichText } from "./SafeRichText";
import { readImageAsDataUrl, resolveLinkedAuthoringContext } from "./blog-authoring-utils";
import {
  blogMediaUrls,
  normalizeBlogFieldType,
  serializeBlogCustomFieldValues,
  uploadBlogAsset,
  validateBlogCustomFieldValues,
  type BlogCategory,
  type BlogCustomFieldValue,
  type BlogForm,
  type BlogFormField,
  type BlogFormSection,
} from "@ihp/shared";
import { useBlogCategoriesQuery, useMyBlogFormQuery, useMyBlogPostQuery, useSubmitBlogPostMutation, useUpdateBlogPostMutation } from "./useBlogQueries";

// These keys belong to the post's core columns or a dedicated control, never to `custom_fields`.
// The backend rejects any of them submitted as custom values ("This form has no field ...").
const MIN_CHANGE_SUMMARY_LENGTH = 10;
const CHANGE_SUMMARY_ERROR = `Please enter a change summary (at least ${MIN_CHANGE_SUMMARY_LENGTH} characters) explaining your revisions to the reviewer.`;

const CORE_FIELD_KEYS = new Set([
  "title", "excerpt", "summary", "content", "article_content", "post_title_slug",
  "category", "category_id", "tags", "article_tags",
  "cover_image", "cover_image_url", "cover_image_file",
  "additional_images", "additional_image", "image_list",
  "reference_url", "reference_urls",
  "supporting_document", "supporting_documents",
]);

function normalizeValue(value: unknown): BlogCustomFieldValue {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  return String(value);
}

function asFieldRecord(value: unknown): Record<string, BlogCustomFieldValue> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeValue(item)]));
}

function mediaValues(value: BlogCustomFieldValue | undefined): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  if (typeof value === "string" && value.trim()) return value.split(",").map((item) => item.trim()).filter(Boolean);
  return value === undefined || value === null ? [] : [String(value)];
}

/** Keeps only keys the active form exposes as genuine custom fields. */
function buildCustomFieldPayload(
  customFields: Record<string, BlogCustomFieldValue>,
  form: BlogForm | null,
): Record<string, BlogCustomFieldValue> {
  const formKeys = new Set((form?.sections ?? []).flatMap((section) => section.fields.map((field) => field.key.toLowerCase())));
  return Object.fromEntries(
    Object.entries(customFields).filter(([key]) => {
      const normalizedKey = key.toLowerCase();
      return !CORE_FIELD_KEYS.has(normalizedKey) && (formKeys.size === 0 || formKeys.has(normalizedKey));
    }),
  );
}

export default function EnterpriseBlogRevisionScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const postId = searchParams.get("id");
  const { enterpriseId, isLoadingEnterprise } = useCurrentEnterprise();
  const { roles, isLoading: isLoadingAuth } = useAuth();
  const canManageArticles = canManageEnterpriseArticles(roles, isLoadingAuth);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [coverPreviewUrl, setCoverPreviewUrl] = useState("");
  const [isCoverUploading, setIsCoverUploading] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<Record<string, BlogCustomFieldValue>>({});
  const [changeNotes, setChangeNotes] = useState("");
  const [uploadingKeys, setUploadingKeys] = useState<ReadonlySet<string>>(new Set());
  const [submittedFieldErrors, setSubmittedFieldErrors] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const initializedKeyRef = useRef("");

  const isBlogsPath = typeof window !== "undefined" && window.location.pathname.startsWith("/admin/blogs");
  const basePath = isBlogsPath ? "/admin/blogs" : "/admin/my-blogs";

  const postQuery = useMyBlogPostQuery(postId, enterpriseId);
  const categoriesQuery = useBlogCategoriesQuery();
  const post = postQuery.data;
  const source = post?.pending_revision ?? post;
  const needsFallbackForm = Boolean(post && !post.form);
  const formQuery = useMyBlogFormQuery(source?.kind ?? post?.kind ?? "blog", enterpriseId, needsFallbackForm && Boolean(enterpriseId));
  const form: BlogForm | null = post?.form ?? formQuery.data ?? null;
  const categories: BlogCategory[] = categoriesQuery.data ?? [];
  const canLoad = Boolean(postId && enterpriseId);
  const accessDenied = Boolean(post?.enterprise_id && enterpriseId && post.enterprise_id !== enterpriseId);
  const loading = isLoadingEnterprise || (canLoad && (postQuery.isPending || categoriesQuery.isPending || (needsFallbackForm && formQuery.isPending)));
  const queryError = postQuery.error instanceof Error ? postQuery.error.message : "";
  const categoriesError = categoriesQuery.error instanceof Error ? categoriesQuery.error.message : "";
  const error = loadError || queryError || categoriesError || (!isLoadingEnterprise && !canLoad ? "The article could not be identified." : "");
  const updateMutation = useUpdateBlogPostMutation();
  const submitMutation = useSubmitBlogPostMutation();
  const saving = updateMutation.isPending || submitMutation.isPending;

  // The queries own remote state; this effect only seeds the editable draft once per loaded post/form.
  useEffect(() => {
    if (!post || !categoriesQuery.data || (needsFallbackForm && !formQuery.data)) return;
    const initializationKey = `${post.id}:${form?.id ?? ""}`;
    if (initializedKeyRef.current === initializationKey) return;
    const revisionSource = post.pending_revision ?? post;
    setTitle(revisionSource.title ?? post.title ?? "");
    setSummary(revisionSource.excerpt ?? post.excerpt ?? "");
    setContent(revisionSource.content ?? post.content ?? "");
    setCategoryId(revisionSource.category_id ?? post.category_id ?? "");
    const loadedCustomFields = asFieldRecord({ ...post.custom_fields, ...revisionSource.custom_fields });
    // Legacy drafts may have stored the cover in custom_fields.cover_image; keep it as the root cover.
    setCoverImageUrl(revisionSource.cover_image_url ?? post.cover_image_url ?? mediaValues(loadedCustomFields.cover_image)[0] ?? "");
    setCoverPreviewUrl("");
    setTags(revisionSource.tags ?? post.tags ?? []);
    setCustomFields(loadedCustomFields);
    initializedKeyRef.current = initializationKey;
  }, [post, categoriesQuery.data, formQuery.data, form?.id, needsFallbackForm]);

  const customFieldSections = useMemo<BlogFormSection[]>(() => (form?.sections ?? [])
    .filter((section) => section.visible !== false)
    .map((section) => ({
      ...section,
      fields: (section.fields ?? []).filter(
        (field) => field.visible !== false && !CORE_FIELD_KEYS.has(field.key.toLowerCase()),
      ),
    }))
    .filter((section) => section.fields.length > 0), [form]);

  const setFieldValue = (key: string, value: BlogCustomFieldValue) => setCustomFields((current) => ({ ...current, [key]: value }));

  const uploadField = async (field: BlogFormField, files: FileList | null) => {
    if (!files?.length) return;
    setUploadingKeys((current) => new Set(current).add(field.key));
    setLoadError("");
    try {
      const isImage = normalizeBlogFieldType(field.type) === "media_upload";
      const uploaded = await Promise.all(Array.from(files).map((file) => uploadBlogAsset(file, isImage ? "image" : "document")));
      const urls = uploaded.map((item) => item.url).filter(Boolean);
      const combined = [...blogMediaUrls(customFields[field.key]), ...urls];
      setFieldValue(field.key, isImage ? combined : combined[0] ?? "");
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Unable to upload the selected file.");
    } finally {
      setUploadingKeys((current) => {
        const next = new Set(current);
        next.delete(field.key);
        return next;
      });
    }
  };

  const handleUploadCoverImage = async (file: File) => {
    setIsCoverUploading(true);
    setLoadError("");
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setCoverPreviewUrl(dataUrl);
      const uploaded = await uploadBlogAsset(file, "cover_image");
      setCoverImageUrl(uploaded.url);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Unable to upload cover image.");
    } finally {
      setIsCoverUploading(false);
    }
  };

  const removeUploadedValue = (key: string, urlToRemove: string) => {
    const remaining = blogMediaUrls(customFields[key]).filter((url) => url !== urlToRemove);
    setFieldValue(key, remaining.length > 1 ? remaining : remaining[0] ?? "");
  };

  const validate = () => {
    if (title.trim().length < 5) return "Please provide a title with at least 5 characters.";
    if (!summary.trim() || !content.trim() || !categoryId.trim()) return "Complete the summary, content, and category before continuing.";
    const fieldErrors = validateBlogCustomFieldValues(customFieldSections, customFields);
    setSubmittedFieldErrors(fieldErrors);
    const [, firstMessage] = Object.entries(fieldErrors)[0] ?? [];
    return firstMessage ?? "";
  };

  const buildPayload = (withNotes: boolean) => {
    const customFieldPayload = serializeBlogCustomFieldValues(
      buildCustomFieldPayload(customFields, form),
      (form?.sections ?? []).flatMap((section) => section.fields ?? []),
    );
    const additionalImageUrls = mediaValues(customFields.additional_images);
    const referenceUrls = mediaValues(customFields.reference_urls ?? customFields.reference_url);
    const documentUrls = mediaValues(customFields.supporting_documents);
    const resolvedCoverUrl = coverImageUrl || mediaValues(customFields.cover_image)[0] || null;
    return {
      ...(additionalImageUrls.length > 0 ? { additional_images: additionalImageUrls } : {}),
      ...(referenceUrls.length > 0 ? { reference_urls: referenceUrls } : {}),
      ...(documentUrls.length > 0
        ? { supporting_documents: documentUrls.map((url) => ({ url, name: url.split("/").pop() || "Supporting document" })) }
        : {}),
      kind: post?.kind ?? "blog", title, excerpt: summary, content, category_id: categoryId,
      cover_image_url: resolvedCoverUrl, tags, custom_fields: customFieldPayload,
      form_id: form?.id || post?.form_id || null, form_version: form?.version ?? post?.form_version ?? null,
      revision: true, ...(post?.version ? { base_version: post.version } : {}),
      ...(withNotes ? { change_notes: changeNotes } : {}),
    };
  };

  const handleSaveDraft = async () => {
    if (!postId || !post?.is_live || post.status !== "published") { setLoadError("Only a currently published article can be edited from this screen."); return; }
    setLoadError("");
    try {
      await updateMutation.mutateAsync({ id: postId, payload: buildPayload(false) });
      setNotice("Staged revision draft saved. The published article remains unchanged until approval.");
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Unable to save revision draft.");
    }
  };

  const handleSubmitForReview = async () => {
    if (!postId || !post?.is_live || post.status !== "published") { setLoadError("Only a currently published article can be edited from this screen."); return; }
    const validationError = validate();
    if (validationError) { setLoadError(validationError); return; }
    if (changeNotes.trim().length < MIN_CHANGE_SUMMARY_LENGTH) { setLoadError(CHANGE_SUMMARY_ERROR); return; }
    setConfirmOpen(true);
  };

  const executeSubmitRevision = async () => {
    if (!postId) return;
    setLoadError("");
    try {
      await updateMutation.mutateAsync({ id: postId, payload: buildPayload(true) });
      setConfirmOpen(false);
      setNotice("Revision submitted to Super Admin for approval. The current live article remains active until approval.");
      window.setTimeout(() => router.push(basePath), 2000);
    } catch (err: unknown) {
      setConfirmOpen(false);
      setLoadError(err instanceof Error ? err.message : "Unable to submit revision.");
    }
  };

  if (!isLoadingAuth && !canManageArticles) return <main className="min-h-screen bg-[#f8fafc] p-6 text-[#06201c]"><div role="alert" className="mx-auto max-w-3xl rounded-2xl border border-[#e1ebe6] bg-white p-5 text-sm text-[#52736a]">Article editing is unavailable for the current role.</div></main>;
  if (accessDenied) return <main className="min-h-screen bg-[#f8fafc] p-6 text-[#06201c]"><div role="alert" className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Access Denied: This blog post belongs to another enterprise.</div></main>;
  if (loading) return <main className="min-h-screen bg-[#f8fafc] p-6 text-[#06201c]"><div className="mx-auto max-w-7xl animate-pulse space-y-4"><div className="h-8 w-48 rounded bg-[#edf3f0]" /><div className="h-4 w-72 rounded bg-[#edf3f0]" /><div className="h-64 rounded-xl bg-white p-6 shadow-sm" /></div></main>;
  const live = post?.live_version;
  const liveTitle = live?.title || post?.title || "Live Article";
  const liveSummary = live?.excerpt || post?.excerpt || "No summary provided.";
  const liveContent = live?.content || post?.content || "No content.";
  const linkedContext = resolveLinkedAuthoringContext(source ?? {});

  return <main className="min-h-screen bg-[#f8fafc] p-5 text-[#06201c] sm:p-8"><div className="mx-auto max-w-7xl space-y-6"><header className="flex flex-wrap items-end justify-between gap-4"><div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#7f9d94]"><Link href={basePath} className="hover:underline">My Posts</Link><span>/</span><span>Dual-State Revision Safety</span></div><h1 className="mt-1 text-3xl font-bold">Edit Published Article (Revision Mode)</h1><p className="mt-2 text-sm text-[#52736a]">Revisions to live articles do not change the published version until the revision is approved.</p></div><Link href={basePath} className="rounded-xl border border-[#d7e5df] bg-white px-4 py-2.5 text-sm font-semibold text-[#52736a] hover:bg-slate-50">Cancel &amp; Return</Link></header>
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</div>}{notice && <div role="status" className="rounded-xl border border-[#b6dfce] bg-[#eff8f3] p-4 text-sm font-semibold text-[#175245]">{notice}</div>}
    {linkedContext && (
      <div className="rounded-xl border border-[#b6dfce] bg-[#eff8f3] p-4 text-sm text-[#175245]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#52736a]">Linked content context</span>
          <span className="rounded-full border border-[#b6dfce] bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-[#1f6a58]">{linkedContext.module}</span>
        </div>
        <p className="mt-1 font-semibold text-[#06201c]">{linkedContext.entityTitle ?? "Linked item"}</p>
        <p className="mt-0.5 text-xs text-[#52736a]">This revision remains associated with the listing after approval.</p>
      </div>
    )}
    <div className="grid gap-6 lg:grid-cols-2"><section className="flex flex-col rounded-2xl border border-[#b6dfce] bg-white p-6 shadow-sm"><div className="flex items-center justify-between border-b border-[#edf3f0] pb-4"><div><span className="rounded-full bg-[#e8f6ee] px-2.5 py-1 text-xs font-bold text-[#175245]">Public Live Version</span><h2 className="mt-2 text-lg font-bold text-[#06201c]">{liveTitle}</h2></div><span className="text-xs font-semibold text-[#52736a]">Currently Public</span></div><div className="mt-4 space-y-4 text-sm"><div><p className="text-xs font-bold uppercase tracking-wider text-[#7f9d94]">Live Summary</p><p className="mt-1 rounded-xl bg-slate-50 p-3 text-slate-700">{liveSummary}</p></div><div><p className="text-xs font-bold uppercase tracking-wider text-[#7f9d94]">Live Content Preview</p><SafeRichText html={liveContent} className="prose prose-sm mt-1 max-h-72 max-w-none overflow-y-auto rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-700" fallback="No content." /><div className="mt-3"><BlogFormFieldsDisplay sections={form?.sections ?? []} values={(live?.custom_fields ?? post?.custom_fields ?? {}) as any} audience="admin" /></div></div><div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-xs text-amber-800"><strong>Published version:</strong> The current live version remains available while this revision is reviewed.</div></div></section>
      <section className="flex flex-col rounded-2xl border border-purple-200 bg-white p-6 shadow-sm"><div className="flex items-center justify-between border-b border-purple-100 pb-4"><div><span className="rounded-full bg-purple-100 px-2.5 py-1 text-xs font-bold text-purple-800">Staged Revision Draft</span><h2 className="mt-2 text-lg font-bold text-[#06201c]">Update Content</h2></div><span className="text-xs font-semibold text-purple-700">Requires Reapproval</span></div><div className="mt-4 space-y-4">{(() => {
        const systemForm = {
          type: ((source?.kind ?? post?.kind ?? "blog") as "blog" | "news" | "both"),
          title,
          summary,
          content,
          category: categoryId,
          coverImageUrl,
          tags: tags.join(", "),
        };
        const handleSystemFormChange = (updated: Partial<typeof systemForm>) => {
          if (updated.title !== undefined) setTitle(updated.title);
          if (updated.summary !== undefined) setSummary(updated.summary);
          if (updated.content !== undefined) setContent(updated.content);
          if (updated.category !== undefined) setCategoryId(updated.category);
          if (updated.coverImageUrl !== undefined) setCoverImageUrl(updated.coverImageUrl);
          if (updated.tags !== undefined) setTags(updated.tags.split(",").map((tag) => tag.trim()).filter(Boolean));
        };
        return (
          <BlogCustomFieldsRenderer
            sections={form?.sections ?? []}
            customFields={customFields}
            onChange={setFieldValue}
            onUploadMedia={uploadField}
            onRemoveMedia={removeUploadedValue}
            uploadingKeys={uploadingKeys}
            submittedErrors={submittedFieldErrors}
            systemForm={systemForm}
            onSystemFormChange={handleSystemFormChange}
            coverPreviewUrl={coverPreviewUrl}
            onUploadCoverImage={handleUploadCoverImage}
            isCoverUploading={isCoverUploading}
            categories={categories}
            linkedCategoryValue={null}
            matchedLinkedCat={null}
            moduleTitle="Item"
          />
        );
      })()}
<label className="block text-sm font-medium">Reviewer Change Summary (Mandatory)<textarea rows={2} value={changeNotes} onChange={(event) => { setChangeNotes(event.target.value); if (loadError === CHANGE_SUMMARY_ERROR) setLoadError(""); }} className="mt-1.5 w-full rounded-xl border border-purple-200 bg-purple-50/30 px-3.5 py-2.5 text-sm" placeholder="Detail what was revised for the reviewer." /></label><div className="flex flex-wrap justify-end gap-3 pt-4"><button type="button" disabled={saving} onClick={() => { void handleSaveDraft(); }} className="rounded-xl border border-[#d7e5df] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Save Draft Revision</button><button type="button" disabled={saving} onClick={() => { void handleSubmitForReview(); }} className="rounded-xl bg-[#1f6a58] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#175245] disabled:opacity-50">{saving ? "Submitting…" : "Submit for Approval"}</button></div></div></section></div></div><BlogConfirmationModal isOpen={confirmOpen} title="Submit revision for approval?" message="The staged changes will be sent to a Super Admin for review. The current published article stays live until the revision is approved." confirmLabel="Submit Revision" cancelLabel="Keep Editing" isPending={saving} onConfirm={executeSubmitRevision} onCancel={() => setConfirmOpen(false)} /></main>;
}
