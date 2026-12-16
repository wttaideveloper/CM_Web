"use client";

import { useEffect, useMemo, useState } from "react";
import { getPlatformEnterprises } from "@ihp/platform-enterprises";
import {
  useAdminBlogCommentsQuery,
  useRemoveAdminBlogCommentMutation,
  useRestoreAdminBlogCommentMutation,
} from "./usePlatformBlogEngagementQueries";
import type { BlogComment, BlogCommentStatus } from "@ihp/shared";
import { validateRestoreReason } from "@ihp/shared";

interface Props {
  initialBlogId?: string;
}

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "held_for_review", label: "Held for Review" },
  { value: "removed_by_ai", label: "Removed by AI" },
  { value: "removed_by_enterprise_admin", label: "Removed by Enterprise Admin" },
  { value: "removed_by_super_admin", label: "Removed by Super Admin" },
];

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      <td className="px-4 py-3"><div className="h-4 w-32 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-24 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-48 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-20 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-28 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-16 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-20 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-8 w-24 rounded bg-[#e5eee9]" /></td>
    </tr>
  );
}

function statusBadge(status: string) {
  const colors: Record<string, string> = {
    published: "bg-emerald-100 text-emerald-800",
    held_for_review: "bg-amber-100 text-amber-800",
    removed_by_ai: "bg-rose-100 text-rose-800",
    removed_by_enterprise_admin: "bg-slate-200 text-slate-800",
    removed_by_super_admin: "bg-slate-200 text-slate-800",
    deleted_by_user: "bg-gray-200 text-gray-800",
    pending_moderation: "bg-blue-100 text-blue-800",
  };
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${colors[status] ?? "bg-gray-100 text-gray-800"}`}>
      {status}
    </span>
  );
}

function aiBadge(status: string) {
  const colors: Record<string, string> = {
    safe: "bg-emerald-100 text-emerald-800",
    removed: "bg-rose-100 text-rose-800",
    needs_review: "bg-amber-100 text-amber-800",
    failed: "bg-red-100 text-red-800",
  };
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${colors[status] ?? "bg-gray-100 text-gray-800"}`}>
      {status}
    </span>
  );
}

export default function PlatformBlogCommentManagementScreen({ initialBlogId }: Props) {
  const [blogIdFilter, setBlogIdFilter] = useState(initialBlogId ?? "");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [enterpriseId, setEnterpriseId] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [viewComment, setViewComment] = useState<BlogComment | null>(null);
  const [removeTarget, setRemoveTarget] = useState<BlogComment | null>(null);
  const [removeReason, setRemoveReason] = useState("");
  const [removeError, setRemoveError] = useState<string | null>(null);

  const [restoreTarget, setRestoreTarget] = useState<BlogComment | null>(null);
  const [restoreReason, setRestoreReason] = useState("");
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const [enterprises, setEnterprises] = useState<any[]>([]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    getPlatformEnterprises()
      .then((data) => {
        if (active) setEnterprises(data ?? []);
      })
      .catch(() => {
        if (active) setEnterprises([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const params = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      enterprise_id: enterpriseId || undefined,
      blog_id: blogIdFilter || undefined,
      status: statusFilter === "all" ? undefined : (statusFilter as BlogCommentStatus),
      page,
      pageSize: 20,
    }),
    [debouncedSearch, enterpriseId, blogIdFilter, statusFilter, page],
  );

  const commentsQuery = useAdminBlogCommentsQuery(params);
  const removeMutation = useRemoveAdminBlogCommentMutation();
  const restoreMutation = useRestoreAdminBlogCommentMutation();

  const items = commentsQuery.data?.items ?? [];
  const pagination = commentsQuery.data?.pagination;

  const clearBlogFilter = () => {
    setBlogIdFilter("");
    setPage(1);
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    if (!removeReason.trim()) {
      setRemoveError("A reason is required.");
      return;
    }
    setRemoveError(null);
    try {
      await removeMutation.mutateAsync({ commentId: removeTarget.id, reason: removeReason.trim() });
      setRemoveTarget(null);
      setRemoveReason("");
    } catch (err) {
      setRemoveError(err instanceof Error ? err.message : "Failed to remove comment.");
    }
  };

  const isRestoreMandatory = restoreTarget?.status === "removed_by_ai";

  const handleRestore = async () => {
    if (!restoreTarget) return;
    if (isRestoreMandatory) {
      try {
        validateRestoreReason({ status: restoreTarget.status }, restoreReason);
      } catch (err) {
        setRestoreError(err instanceof Error ? err.message : "Invalid reason.");
        return;
      }
    }
    setRestoreError(null);
    try {
      await restoreMutation.mutateAsync({
        commentId: restoreTarget.id,
        reason: restoreReason.trim(),
        currentStatus: restoreTarget.status,
      });
      setRestoreTarget(null);
      setRestoreReason("");
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : "Failed to restore comment.");
    }
  };

  const resetFilters = () => {
    setBlogIdFilter("");
    setSearchInput("");
    setDebouncedSearch("");
    setEnterpriseId("");
    setStatusFilter("all");
    setPage(1);
  };

  return (
    <section className="space-y-4">
      {blogIdFilter && (
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#e8f6ee] px-3 py-1 text-xs font-semibold text-[#1f6a58]">
            Filtered to blog: {blogIdFilter}
          </span>
          <button
            type="button"
            onClick={clearBlogFilter}
            className="text-xs font-semibold text-[#52736a] hover:text-[#06201c]"
          >
            Clear
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-[#dfe9e4] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-[#52736a]">
            Search
            <input
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Comment text or blog title"
              className="mt-1 block w-48 rounded-lg border border-[#dfe9e4] px-2 py-1.5 text-sm"
            />
          </label>

          <label className="text-xs font-semibold text-[#52736a]">
            Enterprise
            <select
              value={enterpriseId}
              onChange={(e) => {
                setEnterpriseId(e.target.value);
                setPage(1);
              }}
              className="mt-1 block w-48 rounded-lg border border-[#dfe9e4] px-2 py-1.5 text-sm"
            >
              <option value="">All enterprises</option>
              {enterprises.map((ent: any) => (
                <option key={ent.id ?? ent.enterprise_id} value={ent.id ?? ent.enterprise_id}>
                  {ent.name ?? ent.enterprise_name ?? ent.id}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-[#52736a]">
            Blog ID
            <input
              value={blogIdFilter}
              onChange={(e) => {
                setBlogIdFilter(e.target.value);
                setPage(1);
              }}
              placeholder="blog_id"
              className="mt-1 block w-40 rounded-lg border border-[#dfe9e4] px-2 py-1.5 text-sm"
            />
          </label>

          <label className="text-xs font-semibold text-[#52736a]">
            Status
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="mt-1 block w-48 rounded-lg border border-[#dfe9e4] px-2 py-1.5 text-sm"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#dfe9e4] px-3 py-1.5 text-sm font-semibold text-[#1f6a58] hover:bg-[#f1f6f3]"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {commentsQuery.isError && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load comments.
          <button
            type="button"
            onClick={() => commentsQuery.refetch()}
            className="ml-2 font-semibold underline hover:text-red-800"
          >
            Retry
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#dfe9e4] bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-[#f5fbf7] text-xs font-bold uppercase tracking-wider text-[#52736a]">
            <tr>
              <th className="px-4 py-3 text-left">Blog Title</th>
              <th className="px-4 py-3 text-left">Enterprise</th>
              <th className="px-4 py-3 text-left">Comment</th>
              <th className="px-4 py-3 text-left">Commented By</th>
              <th className="px-4 py-3 text-left">Date &amp; Time</th>
              <th className="px-4 py-3 text-left">AI Status</th>
              <th className="px-4 py-3 text-left">Current Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {commentsQuery.isLoading &&
              Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)}

            {!commentsQuery.isLoading && items.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-sm text-[#52736a]">
                  No comments match the current filters.
                </td>
              </tr>
            )}

            {!commentsQuery.isLoading &&
              items.map((comment: BlogComment) => {
                const initial = comment.user_display_name?.[0]?.toUpperCase() ?? "U";
                const isRemoved =
                  comment.status === "removed_by_ai" ||
                  comment.status === "removed_by_enterprise_admin" ||
                  comment.status === "removed_by_super_admin";
                return (
                  <tr key={comment.id} className="border-t border-[#eef3f0]">
                    <td className="px-4 py-3 font-semibold text-[#06201c]">{comment.post_title}</td>
                    <td className="px-4 py-3 text-[#35544b]">{comment.enterprise_name ?? comment.enterprise_id}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-[#35544b]" title={comment.content}>
                      {comment.content}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e6f2ee] text-xs font-bold text-[#1f6a58]">
                          {initial}
                        </div>
                        <span className="text-sm text-[#06201c]">{comment.user_display_name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#35544b]">{formatDateTime(comment.created_at)}</td>
                    <td className="px-4 py-3">{aiBadge(comment.ai_status)}</td>
                    <td className="px-4 py-3">{statusBadge(comment.status)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => setViewComment(comment)}
                          className="rounded-lg border border-[#dfe9e4] px-2 py-1 text-xs font-semibold text-[#1f6a58] hover:bg-[#f1f6f3]"
                        >
                          View
                        </button>
                        {!isRemoved && comment.status !== "deleted_by_user" && (
                          <button
                            type="button"
                            onClick={() => {
                              setRemoveTarget(comment);
                              setRemoveReason("");
                              setRemoveError(null);
                            }}
                            className="rounded-lg border border-red-200 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            Remove
                          </button>
                        )}
                        {isRemoved && (
                          <button
                            type="button"
                            onClick={() => {
                              setRestoreTarget(comment);
                              setRestoreReason("");
                              setRestoreError(null);
                            }}
                            className="rounded-lg border border-[#1f6a58] px-2 py-1 text-xs font-semibold text-[#1f6a58] hover:bg-[#e8f6ee]"
                          >
                            Restore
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

      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-[#dfe9e4] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-xs text-[#52736a]">
            Page {pagination.page} of {pagination.total_pages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.total_pages}
            onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
            className="rounded-lg border border-[#dfe9e4] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {viewComment && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-[#06201c]">Comment Details</h2>
            <div className="mt-4 space-y-2 text-sm text-[#35544b]">
              <p><span className="font-semibold">Blog:</span> {viewComment.post_title}</p>
              <p><span className="font-semibold">Enterprise:</span> {viewComment.enterprise_name ?? viewComment.enterprise_id}</p>
              <p><span className="font-semibold">AI Status:</span> {viewComment.ai_status}</p>
              {viewComment.ai_reason && <p><span className="font-semibold">AI Reason:</span> {viewComment.ai_reason}</p>}
              {viewComment.ea_review_reason && <p><span className="font-semibold">EA Review Reason:</span> {viewComment.ea_review_reason}</p>}
              <p><span className="font-semibold">Current Status:</span> {viewComment.status}</p>
              <p className="whitespace-pre-wrap">{viewComment.content}</p>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setViewComment(null)}
                className="rounded-xl border border-[#dfe9e4] px-4 py-2 text-sm font-semibold text-[#52736a] hover:bg-[#f1f6f3]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {removeTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-[#06201c]">Remove Comment</h2>
            <p className="mt-2 text-sm text-[#52736a]">
              Remove this comment? It will no longer be visible to customers.
            </p>
            <textarea
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
              maxLength={500}
              placeholder="Reason (required)"
              className="mt-4 w-full rounded-xl border border-[#dfe9e4] p-3 text-sm"
              rows={4}
            />
            <div className="mt-1 text-right text-xs text-[#52736a]">{removeReason.length}/500</div>
            {removeError && (
              <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {removeError}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRemoveTarget(null);
                  setRemoveReason("");
                  setRemoveError(null);
                }}
                disabled={removeMutation.isPending}
                className="rounded-xl border border-[#dfe9e4] px-4 py-2 text-sm font-semibold text-[#52736a] hover:bg-[#f1f6f3] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRemove}
                disabled={!removeReason.trim() || removeMutation.isPending}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {restoreTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-[#06201c]">Restore Comment</h2>
            <p className="mt-2 text-sm text-[#52736a]">
              {isRestoreMandatory
                ? "A reason is required to restore an AI-removed comment."
                : "Optionally provide a reason for restoring this comment."}
            </p>
            <textarea
              value={restoreReason}
              onChange={(e) => setRestoreReason(e.target.value)}
              maxLength={500}
              placeholder="Reason"
              className="mt-4 w-full rounded-xl border border-[#dfe9e4] p-3 text-sm"
              rows={4}
            />
            <div className="mt-1 text-right text-xs text-[#52736a]">{restoreReason.length}/500</div>
            {isRestoreMandatory && !restoreReason.trim() && (
              <p className="mt-2 text-xs text-red-600">A non-empty reason is required.</p>
            )}
            {restoreError && (
              <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {restoreError}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRestoreTarget(null);
                  setRestoreReason("");
                  setRestoreError(null);
                }}
                disabled={restoreMutation.isPending}
                className="rounded-xl border border-[#dfe9e4] px-4 py-2 text-sm font-semibold text-[#52736a] hover:bg-[#f1f6f3] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRestore}
                disabled={
                  (isRestoreMandatory && !restoreReason.trim()) || restoreMutation.isPending
                }
                className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white hover:bg-[#175245] disabled:opacity-50"
              >
                Restore
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}