"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCurrentEnterprise } from "@ihp/enterprise-runtime";
import { useAuth } from "@ihp/auth";
import { BlogConfirmationModal } from "./BlogConfirmationModal";
import { canManageEnterpriseArticles } from "./article-permissions";
import { BlogCoverImage, BlogMediaThumbnail } from "./BlogCoverImage";
import { resolveBlogCoverImageUrl } from "./blog-authoring-utils";
import { useQuery } from "@tanstack/react-query";
import { getMyBlogHistory, type BlogCustomFieldValue } from "@ihp/shared";
import { BlogFormFieldsDisplay } from "./BlogFormFieldsDisplay";
import { SafeRichText } from "./SafeRichText";
import { useDeleteBlogPostMutation, useMyBlogFormQuery, useMyBlogPostQuery, useUnpublishBlogPostMutation } from "./useBlogQueries";
import EnterpriseBlogEngagementTab from "./EnterpriseBlogEngagementTab";

const statusLabel: Record<string, string> = {
  draft: "Draft",
  pending_approval: "Pending approval",
  changes_requested: "Changes requested",
  rejected: "Rejected",
  published: "Published",
  unpublished: "Unpublished",
};

function formatPostDate(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

/** Displays one tenant-scoped Blog or News post returned by the authenticated My Posts API. */
export default function EnterpriseBlogPostDetailsScreen() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { enterpriseId, isLoadingEnterprise, enterpriseError } = useCurrentEnterprise();
  const { roles, isLoading: isLoadingAuth } = useAuth();
  const canManageArticles = canManageEnterpriseArticles(roles, isLoadingAuth);
  const [loadError, setLoadError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"article" | "engagement" | "history">("article");
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    destructive: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const isBlogsPath = typeof window !== "undefined" && window.location.pathname.startsWith("/admin/blogs");
  const basePath = isBlogsPath ? "/admin/blogs" : "/admin/my-blogs";

  const postQuery = useMyBlogPostQuery(params.id, enterpriseId);
  const post = postQuery.data;
  const isEngagementEligible = post?.kind === "blog" && post?.status === "published";
  const historyQuery = useQuery({
    queryKey: ["my-blog-history", params.id, enterpriseId],
    queryFn: () => getMyBlogHistory(params.id),
    enabled: Boolean(params.id && enterpriseId && activeTab === "history"),
    staleTime: 30_000,
  });
  const hasUsableForm = Boolean(
    post?.form?.sections?.length &&
      post.form.sections.some((section) => (section.fields ?? []).some((field) => Boolean(field.label))),
  );
  const needsFallbackForm = Boolean(post && !hasUsableForm);
  const formQuery = useMyBlogFormQuery(post?.kind ?? "blog", enterpriseId, needsFallbackForm && Boolean(enterpriseId));
  const postForm = hasUsableForm ? post?.form ?? null : formQuery.data ?? post?.form ?? null;
  const unpublishMutation = useUnpublishBlogPostMutation();
  const deleteMutation = useDeleteBlogPostMutation();

  const canLoad = Boolean(params.id && enterpriseId);
  const accessDenied = Boolean(post?.enterprise_id && enterpriseId && post.enterprise_id !== enterpriseId);
  const loading = isLoadingEnterprise || (canLoad && (postQuery.isPending || (needsFallbackForm && formQuery.isPending)));
  const queryError = postQuery.error instanceof Error ? postQuery.error.message : "";
  const error = loadError || queryError || (!isLoadingEnterprise && !canLoad ? "Unable to load this post." : "");
  const actionBusy = unpublishMutation.isPending || deleteMutation.isPending;

  const decisionBanner = post?.status === "published"
    ? { tone: "emerald", title: "Approved & published", message: "Super Admin approved this submission and it is now live." }
    : post?.status === "changes_requested"
    ? { tone: "amber", title: "Changes requested", message: "Super Admin asked for updates before this article can be published." }
    : post?.status === "rejected"
    ? { tone: "rose", title: "Submission rejected", message: "Super Admin declined this submission. Review the feedback below before resubmitting." }
    : null;

  useEffect(() => {
    if (!isEngagementEligible && activeTab === "engagement") {
      setActiveTab("article");
    }
  }, [isEngagementEligible, activeTab]);

  if (accessDenied) return <main className="min-h-screen bg-[#f8fafc] p-6"><div role="alert" className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Access Denied: This blog post belongs to another enterprise.</div></main>;
  if (error || (!isLoadingEnterprise && enterpriseError)) return <main className="min-h-screen bg-[#f8fafc] p-6"><div role="alert" className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error || enterpriseError}</div></main>;
  if (loading || !post) return <main className="min-h-screen bg-[#f8fafc] p-6"><div role="status" className="mx-auto max-w-3xl animate-pulse space-y-4"><div className="h-8 w-64 rounded bg-[#e5eee9]" /><div className="h-64 rounded-2xl bg-white" /></div></main>;

  return (
    <main className="min-h-screen bg-[#f8fafc] p-5 text-[#06201c] sm:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href={basePath} className="text-sm font-semibold text-[#1f6a58] hover:underline">← Back to My Posts</Link>
        {decisionBanner && (
          <div
            role="status"
            className={`rounded-2xl border p-4 text-sm ${
              decisionBanner.tone === "emerald"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : decisionBanner.tone === "amber"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <p className="font-bold">{decisionBanner.title}</p>
            <p className="mt-1">{decisionBanner.message}</p>
          </div>
        )}
        <header className="overflow-hidden rounded-2xl border border-[#dfe9e4] bg-white shadow-sm">
          <div className="max-h-[360px] w-full overflow-hidden bg-[#f4faf7]">
            <BlogCoverImage
              imageUrl={post.cover_image_url}
              title={post.title || "Article cover"}
              type={post.kind === "news" ? "news" : post.kind === "both" ? "both" : "blog"}
              status={post.status}
              label="No cover image"
              containerClassName="max-h-[360px] w-full"
              imageClassName="max-h-[360px] w-full object-cover"
            />
          </div>
          <div className="p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#f1f6f3] px-2 py-1 text-xs font-semibold uppercase text-[#52736a]">{post.kind}</span>
            {post.category && <span className="rounded-md bg-[#e8f6ee] px-2 py-1 text-xs font-semibold text-[#26705d]">{post.category}</span>}
            <span className="rounded-full bg-[#eef7f2] px-3 py-1 text-xs font-semibold">{statusLabel[post.status] ?? post.status}</span>
          </div>
          <h1 className="mt-3 text-3xl font-bold">{post.title}</h1>
          <p className="mt-3 text-sm text-[#52736a]">
            {post.author_name ? `By ${post.author_name} · ` : ""}
            Published {formatPostDate(post.published_at)} · Updated {formatPostDate(post.updated_at)}
          </p>
          {canManageArticles && post.status === "published" && post.is_live && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => {
                setConfirmDialog({
                  isOpen: true,
                  title: "Unpublish this article?",
                  message: "It will immediately be hidden from readers and return to an unpublished status.",
                  confirmLabel: "Unpublish Article",
                  destructive: true,
                  onConfirm: async () => {
                    setLoadError("");
                    setConfirmDialog(null);
                    try {
                      await unpublishMutation.mutateAsync({ id: post.id });
                      setActionMessage("Article unpublished. It is no longer publicly available.");
                    } catch (reason: unknown) {
                      setLoadError(reason instanceof Error ? reason.message : "Unable to unpublish this article.");
                    }
                  },
                });
              }}
              className="mt-5 rounded-xl border border-amber-300 px-4 py-2.5 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
            >
              Unpublish
            </button>
          )}
          {canManageArticles && post.status === "published" && post.is_live && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => router.push(`${basePath}/edit-revision?id=${encodeURIComponent(post.id)}`)}
              className="mt-5 ml-3 rounded-xl bg-[#1f6a58] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#175245] transition-colors disabled:opacity-50"
            >
              Edit &amp; submit changes
            </button>
          )}
          {canManageArticles && (post.status === "draft" || post.status === "rejected") && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => {
                const isDraft = post.status === "draft";
                setConfirmDialog({
                  isOpen: true,
                  title: isDraft ? "Delete this draft?" : "Discard this rejected post?",
                  message: isDraft
                    ? "This removes the draft post completely from My Posts. This action cannot be undone."
                    : "This removes the rejected post proposal from your posts list.",
                  confirmLabel: isDraft ? "Delete Draft" : "Discard Post",
                  destructive: true,
                  onConfirm: async () => {
                    setLoadError("");
                    setConfirmDialog(null);
                    try {
                      await deleteMutation.mutateAsync(post.id);
                      router.replace(basePath);
                    } catch (reason: unknown) {
                      setLoadError(reason instanceof Error ? reason.message : "Unable to delete this post.");
                    }
                  },
                });
              }}
              className="mt-5 ml-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              {post.status === "draft" ? "Delete draft" : "Discard post"}
            </button>
          )}
          {actionMessage && <p role="status" className="mt-3 text-sm font-semibold text-[#175245]">{actionMessage}</p>}
          {canManageArticles && (post.status === "changes_requested" || post.status === "rejected") && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
              <p className="font-semibold">Reviewer feedback</p>
              <p className="mt-1 whitespace-pre-wrap">{post.reviewer_note || "Please review the submission and make the requested updates before resubmitting."}</p>
            </div>
          )}
          {(post.status === "changes_requested" || post.status === "rejected") && (
            <button
              type="button"
              onClick={() => router.push(`${basePath}?edit=${encodeURIComponent(post.id)}`)}
              className="mt-5 rounded-xl bg-[#1f6a58] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#175245]"
            >
              Edit &amp; resubmit
            </button>
          )}
          </div>
        </header>
        <div role="tablist" aria-label="Post sections" className="flex flex-wrap gap-2 rounded-2xl border border-[#dfe9e4] bg-white p-2 shadow-sm">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "article"}
            onClick={() => setActiveTab("article")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${activeTab === "article" ? "bg-[#1f6a58] text-white" : "text-[#52736a] hover:bg-[#f1f6f3]"}`}
          >
            Article Content
          </button>
          {isEngagementEligible && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "engagement"}
              onClick={() => setActiveTab("engagement")}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${activeTab === "engagement" ? "bg-[#1f6a58] text-white" : "text-[#52736a] hover:bg-[#f1f6f3]"}`}
            >
              Engagement
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            onClick={() => setActiveTab("history")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${activeTab === "history" ? "bg-[#1f6a58] text-white" : "text-[#52736a] hover:bg-[#f1f6f3]"}`}
          >
            Timeline &amp; History
          </button>
        </div>
        {activeTab === "engagement" && isEngagementEligible ? (
          <EnterpriseBlogEngagementTab post={post} isEngagementEligible={isEngagementEligible} />
        ) : activeTab === "history" ? (
          <section className="rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-sm space-y-4" aria-label="Post timeline and history">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#7f9d94]">Submission &amp; Approval Timeline</h2>
            {historyQuery.isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-[#f1f6f3]" />)}
              </div>
            ) : historyQuery.isError ? (
              <p className="text-sm text-red-700">Unable to load post history right now.</p>
            ) : (historyQuery.data?.items ?? []).length === 0 ? (
              <p className="text-sm text-[#52736a]">No lifecycle events recorded for this post yet.</p>
            ) : (
              <ol className="space-y-3">
                {(historyQuery.data?.items ?? []).map((entry) => (
                  <li key={entry.id} className="rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold capitalize text-[#06201c]">{entry.action.replace(/[_-]+/g, " ")}</span>
                      <span className="text-xs text-[#7f9d94]">{formatPostDate(entry.created_at)}</span>
                    </div>
                    {(entry.from_status || entry.to_status) && (
                      <p className="mt-1 text-xs font-semibold text-[#1f6a58]">
                        {entry.from_status ? `${entry.from_status} → ` : ""}{entry.to_status ?? ""}
                      </p>
                    )}
                    {entry.reason && <p className="mt-1 text-xs text-[#35544b]">{entry.reason}</p>}
                    {entry.actor_name && (
                      <p className="mt-1 text-[11px] text-[#7f9d94]">
                        By {entry.actor_name}{entry.actor_role ? ` (${entry.actor_role})` : ""}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        ) : (
          <>
        <article className="rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-sm">
          <section className="rounded-xl border border-[#dceee5] bg-[#f5fbf7] p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#52736a]">At a glance</h2>
            <p className="mt-2 text-base leading-7 text-[#35544b]">{post.excerpt || "No summary provided."}</p>
          </section>
          <section className="mt-8">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#7f9d94]">Article</h2>
            <SafeRichText
              html={post.content || "No content provided."}
              className="prose prose-sm mt-3 max-w-none leading-7 text-[#35544b]"
              fallback="No content provided."
            />
          </section>
        </article>
        {post.custom_fields && Object.keys(post.custom_fields).length > 0 && (
          <article className="rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-sm">
            <BlogFormFieldsDisplay
              sections={postForm?.sections ?? []}
              values={post.custom_fields as Record<string, BlogCustomFieldValue>}
              resolveMediaUrl={resolveBlogCoverImageUrl}
              renderImage={(url, label) => (
                <BlogMediaThumbnail
                  url={url}
                  alt={label}
                  className="h-24 w-24 rounded-lg border border-[#d7e5df] object-cover"
                  status={post.status}
                />
              )}
            />
          </article>
        )}
          </>
        )}
      </div>
      {confirmDialog && (
        <BlogConfirmationModal
          isOpen={confirmDialog.isOpen}
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel}
          destructive={confirmDialog.destructive}
          isPending={actionBusy}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}
    </main>
  );
}
