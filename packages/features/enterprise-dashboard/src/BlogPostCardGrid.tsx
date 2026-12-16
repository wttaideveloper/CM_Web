"use client";

import { useState, useEffect, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { BlogCategory, BlogPostFields, BlogLinkedEntity, BlogModuleKey } from "@ihp/shared";
import { BlogCoverImage } from "./BlogCoverImage";
import { blogAuthoringModuleFor } from "./blog-authoring-utils";

const LINKED_MODULE_LABELS = {
  events: "Event",
  trainings: "Training",
  products: "Product",
  services: "Service",
} as const;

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

const STATUS_LABEL: Record<PostStatus, string> = {
  draft: "Draft",
  pending_review: "Pending approval",
  changes_requested: "Changes requested",
  rejected: "Rejected",
  published: "Published",
  unpublished: "Unpublished",
};

/** Appends the UTC designator when the API omits an explicit timezone. */
function normalizeUtcIsoString(value: string | null | undefined): string {
  if (!value?.trim()) return "";
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}T/.test(trimmed) && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)
    ? `${trimmed}Z`
    : trimmed;
}

function formatBlogListDate(value: string | null | undefined): string {
  if (!value) return "—";
  const normalized = normalizeUtcIsoString(value);
  if (!normalized) return "—";
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

interface PostCardCoverImageProps {
  readonly imageUrl: string | null | undefined;
  readonly title: string;
  readonly type: "blog" | "news" | "both";
  readonly status: PostStatus;
}

function PostCardCoverImage({ imageUrl, title, type, status }: PostCardCoverImageProps) {
  return (
    <BlogCoverImage
      imageUrl={imageUrl}
      title={title}
      type={type}
      status={status}
      imageClassName="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
    />
  );
}

interface BlogPostCardGridProps {
  posts: Post[];
  visiblePosts: Post[];
  isLoading: boolean;
  isLoadingEnterprise: boolean;
  enterpriseUnavailable: boolean;
  totalCount: number;
  categories: BlogCategory[];
  detailsBasePath: string;
  onOpenEdit: (post: Post) => void;
  onUnpublish: (post: Post) => void;
  onRemoveDraft: (post: Post) => void;
  onOpenCreate: () => void;
  canManageArticles?: boolean;
}

export function BlogPostCardGrid({
  posts,
  visiblePosts,
  isLoading,
  isLoadingEnterprise,
  enterpriseUnavailable,
  totalCount: _totalCount,
  categories,
  detailsBasePath,
  onOpenEdit,
  onUnpublish,
  onRemoveDraft,
  onOpenCreate,
  canManageArticles = true,
}: BlogPostCardGridProps) {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [openActionPostId, setOpenActionPostId] = useState<string | null>(null);
  const [actionMenuPosition, setActionMenuPosition] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!openActionPostId) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest(`[data-post-action-menu="${openActionPostId}"]`)) {
        return;
      }
      setOpenActionPostId(null);
      setActionMenuPosition(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenActionPostId(null);
        setActionMenuPosition(null);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openActionPostId]);

  const toggleActionMenu = (event: MouseEvent<HTMLButtonElement>, postId: string) => {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setActionMenuPosition({ top: rect.bottom + 6, left: Math.max(8, rect.right - 190) });
    setOpenActionPostId((current) => (current === postId ? null : postId));
  };

  if (isLoading || isLoadingEnterprise) {
    return (
      <div role="status" className="grid gap-3 p-5">
        {[1, 2, 3].map((row) => (
          <div key={row} className="h-16 animate-pulse rounded-xl bg-[#f1f6f3]" />
        ))}
      </div>
    );
  }

  if (enterpriseUnavailable) {
    return (
      <div className="px-6 py-16 text-center">
        <h2 className="text-lg font-semibold">Enterprise unavailable</h2>
        <p className="mt-2 text-sm text-[#52736a]">
          We could not securely identify your enterprise, so your posts are not being displayed.
        </p>
      </div>
    );
  }

  if (visiblePosts.length === 0) {
    return (
      <div className="px-6 py-16 text-center">
        <h2 className="text-lg font-semibold">
          {posts.length ? "No posts match these filters" : "No posts yet"}
        </h2>
        <p className="mt-2 text-sm text-[#52736a]">
          Create a draft to get started. Submit it for review when it is ready.
        </p>
        {!posts.length && canManageArticles && (
          <button
            type="button"
            onClick={onOpenCreate}
            className="mt-5 rounded-xl border border-[#1f6a58] px-4 py-2.5 text-sm font-semibold text-[#175245]"
          >
            Create your first post
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-6 bg-[#fbfdfc]/60 min-h-[320px] space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#52736a]">
          Showing {visiblePosts.length} {visiblePosts.length === 1 ? "post" : "posts"}
        </p>
        <div className="inline-flex rounded-xl border border-[#d7e5df] bg-white p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`rounded-lg px-3 py-1 transition-colors ${viewMode === "grid" ? "bg-[#1f6a58] text-white" : "text-[#52736a] hover:text-[#06201c]"}`}
          >
            Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`rounded-lg px-3 py-1 transition-colors ${viewMode === "table" ? "bg-[#1f6a58] text-white" : "text-[#52736a] hover:text-[#06201c]"}`}
          >
            Table
          </button>
        </div>
      </div>

      {viewMode === "table" ? (
        <div className="overflow-x-auto rounded-2xl border border-[#e1ebe6] bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f5fbf7] text-[11px] font-bold uppercase tracking-wider text-[#52736a]">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf3f0]">
              {visiblePosts.map((post) => {
                const category = categories.find((item) => item.id === post.category)?.name ?? post.category ?? "General";
                return (
                  <tr key={post.id} className="hover:bg-[#f8fbf9]">
                    <td className="px-4 py-3 font-semibold text-[#06201c]">
                      <Link href={`${detailsBasePath}/${encodeURIComponent(post.id)}`} className="hover:text-[#1f6a58] hover:underline">
                        {post.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52736a]">{post.type === "news" ? "News" : post.type === "both" ? "Blog & News" : "Blog"}</td>
                    <td className="px-4 py-3 text-xs text-[#52736a]">{category}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#175245]">{STATUS_LABEL[post.status]}</td>
                    <td className="px-4 py-3 text-xs text-[#7f9d94]">{formatBlogListDate(post.updatedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link href={`${detailsBasePath}/${encodeURIComponent(post.id)}`} className="rounded-lg border border-[#d7e5df] px-2.5 py-1 text-xs font-semibold text-[#175245] hover:bg-[#f4faf7]">
                          View
                        </Link>
                        {post.status !== "pending_review" && (
                          <button type="button" onClick={() => onOpenEdit(post)} className="rounded-lg border border-[#1f6a58] px-2.5 py-1 text-xs font-semibold text-[#1f6a58] hover:bg-[#e8f6ee]">
                            {post.status === "changes_requested" || post.status === "rejected" ? "Fix & Resubmit" : "Edit"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {visiblePosts.map((post) => {
        const category = categories.find((item) => item.id === post.category)?.name ?? post.category ?? "General";
        const linkedModule = blogAuthoringModuleFor(post.module)
          ?? (post.linkedEntity?.type ? blogAuthoringModuleFor(post.linkedEntity.type) : null);
        return (
          // A hover transform would become the containing block for the fixed action menu.
          <article
            key={post.id}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white shadow-xs transition-all duration-200 hover:border-[#b6dfce] hover:shadow-md"
          >
            <div className="relative h-44 w-full shrink-0 overflow-hidden bg-[#f4faf7] border-b border-[#edf3f0]">
              <PostCardCoverImage imageUrl={post.coverImageUrl} title={post.title} type={post.type} status={post.status} />
              <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2 pointer-events-none">
                <span className="inline-flex items-center gap-1 truncate max-w-[55%] rounded-full border border-[#d7e5df] bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#175245] shadow-xs backdrop-blur-xs">
                  <span className="text-[10px]" aria-hidden="true">📁</span>
                  <span className="truncate">{category}</span>
                </span>
                <div className="flex items-center gap-1.5 pointer-events-auto">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-xs backdrop-blur-xs border ${
                      post.status === "published"
                        ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                        : post.status === "changes_requested"
                        ? "bg-amber-50 text-amber-900 border-amber-300"
                        : post.status === "pending_review"
                        ? "bg-sky-50 text-sky-900 border-sky-300"
                        : post.status === "rejected"
                        ? "bg-rose-50 text-rose-900 border-rose-300"
                        : "bg-slate-100 text-slate-800 border-slate-300"
                    }`}
                  >
                    {STATUS_LABEL[post.status]}
                  </span>
                  <div
                    className="relative inline-block text-left pointer-events-auto z-30"
                    data-post-action-menu={post.id}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label={`More actions for ${post.title || "post"}`}
                      aria-haspopup="menu"
                      aria-expanded={openActionPostId === post.id}
                      onClick={(event) => toggleActionMenu(event, post.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[#d7e5df] bg-white/95 text-[#175245] shadow-xs backdrop-blur-xs transition-colors hover:bg-white hover:border-[#b6dfce] focus:outline-none focus:ring-2 focus:ring-[#1f6a58]/30"
                    >
                      <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                        <circle cx="12" cy="5" r="1.75" />
                        <circle cx="12" cy="12" r="1.75" />
                        <circle cx="12" cy="19" r="1.75" />
                      </svg>
                    </button>
                    {openActionPostId === post.id && (
                      <div
                        role="menu"
                        data-post-action-menu={post.id}
                        style={actionMenuPosition ?? undefined}
                        className="fixed z-[999] min-w-[190px] overflow-hidden rounded-xl border border-[#d7e5df] bg-white py-1.5 text-left shadow-2xl animate-in fade-in zoom-in-95 duration-100"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenActionPostId(null);
                            setActionMenuPosition(null);
                            router.push(`${detailsBasePath}/${encodeURIComponent(post.id)}`);
                          }}
                          className="flex w-full items-center px-4 py-2 text-xs font-semibold text-[#175245] hover:bg-[#f4faf7]"
                        >
                          View details
                        </button>
                        {canManageArticles && (post.status === "published" || post.status === "unpublished") && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenActionPostId(null);
                              setActionMenuPosition(null);
                              post.status === "published"
                                ? router.push(`${detailsBasePath}/edit-revision?id=${encodeURIComponent(post.id)}`)
                                : void onOpenEdit(post);
                            }}
                            className="flex w-full items-center px-4 py-2 text-xs font-semibold text-[#175245] hover:bg-[#f4faf7]"
                          >
                            {post.status === "published" ? "Edit & submit changes" : "Edit & resubmit"}
                          </button>
                        )}
                        {canManageArticles && (post.status === "draft" || post.status === "changes_requested" || post.status === "rejected") && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenActionPostId(null);
                              setActionMenuPosition(null);
                              void onOpenEdit(post);
                            }}
                            className="flex w-full items-center px-4 py-2 text-xs font-semibold text-[#175245] hover:bg-[#e8f6ee]"
                          >
                            {post.status === "draft" ? "Edit" : "Edit & resubmit"}
                          </button>
                        )}
                        {canManageArticles && post.status === "published" && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenActionPostId(null);
                              setActionMenuPosition(null);
                              void onUnpublish(post);
                            }}
                            className="flex w-full items-center px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                          >
                            Unpublish
                          </button>
                        )}
                        {canManageArticles && post.status === "draft" && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenActionPostId(null);
                              setActionMenuPosition(null);
                              void onRemoveDraft(post);
                            }}
                            className="flex w-full items-center border-t border-[#edf3f0] px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Delete draft
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-1 flex-col p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                    post.type === "news"
                      ? "bg-[#eff8f3] text-[#175245] border-[#b6dfce]"
                      : post.type === "both"
                      ? "bg-[#e8f6ee] text-[#1f6a58] border-[#a3d7c3]"
                      : "bg-[#f4faf7] text-[#2c4e44] border-[#d7e5df]"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${post.type === "news" ? "bg-[#175245]" : post.type === "both" ? "bg-[#1f6a58]" : "bg-[#2c4e44]"}`} />
                  {post.type === "news" ? "News Bulletin" : post.type === "both" ? "Blog & News" : "Blog Article"}
                </span>
                {linkedModule && (
                  <span
                    title={post.linkedEntity?.id ?? undefined}
                    className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-[10px] font-bold text-purple-800"
                  >
                    <span aria-hidden="true">🔗</span>
                    Linked {LINKED_MODULE_LABELS[linkedModule]}
                  </span>
                )}
                {post.tags && (
                  <span className="text-[11px] text-[#7f9d94] truncate max-w-[150px]">
                    Tags: {post.tags}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => router.push(`${detailsBasePath}/${encodeURIComponent(post.id)}`)}
                className="mt-2.5 text-left text-base font-bold text-[#06201c] hover:text-[#1f6a58] transition-colors line-clamp-2 leading-snug"
              >
                {post.title || "Untitled post"}
              </button>
              <p className="mt-2 line-clamp-2 min-h-[36px] text-xs leading-relaxed text-[#52736a]">
                {post.summary || "No summary provided."}
              </p>
              {post.feedback && (post.status === "changes_requested" || post.status === "rejected") && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
                  <span className="block font-bold text-[10px] uppercase tracking-wider text-amber-800 mb-0.5">
                    Reviewer Feedback
                  </span>
                  <p className="line-clamp-2 leading-relaxed text-xs">{post.feedback}</p>
                </div>
              )}
              <div className="mt-auto pt-4 border-t border-[#edf3f0] grid grid-cols-2 gap-3 text-xs text-[#52736a]">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#7f9d94]">Created at</p>
                  <time dateTime={normalizeUtcIsoString(post.createdAt)} className="mt-0.5 block truncate font-medium text-[#06201c]">
                    {formatBlogListDate(post.createdAt)}
                  </time>
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#7f9d94]">Updated at</p>
                  <time dateTime={normalizeUtcIsoString(post.updatedAt)} className="mt-0.5 block truncate font-medium text-[#06201c]">
                    {formatBlogListDate(post.updatedAt)}
                  </time>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-[#edf3f0] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => router.push(`${detailsBasePath}/${encodeURIComponent(post.id)}`)}
                  className="text-xs font-semibold text-[#1f6a58] hover:text-[#175245] hover:underline"
                >
                  View post details &rarr;
                </button>
                {canManageArticles && (post.status === "changes_requested" || post.status === "rejected") && (
                  <button
                    type="button"
                    onClick={() => void onOpenEdit(post)}
                    className="rounded-lg bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#175245] transition-colors"
                  >
                    Edit &amp; resubmit
                  </button>
                )}
                {canManageArticles && post.status === "draft" && (
                  <button
                    type="button"
                    onClick={() => void onOpenEdit(post)}
                    className="rounded-lg bg-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#175245] transition-colors"
                  >
                    Edit draft
                  </button>
                )}
                {canManageArticles && post.status === "published" && (
                  <button
                    type="button"
                    onClick={() => router.push(`${detailsBasePath}/edit-revision?id=${encodeURIComponent(post.id)}`)}
                    className="rounded-lg border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#175245] hover:bg-[#f4faf7] transition-colors"
                  >
                    Edit &amp; submit changes
                  </button>
                )}
              </div>
            </div>
          </article>
        );
      })}
      </div>
      )}
    </div>
  );
}
