"use client";

import { useMemo, useState } from "react";
import {
  useAdminBlogCommentsQuery,
  useAdminBlogEngagementOverviewQuery,
  useAdminBlogModerationHistoryQuery,
} from "./usePlatformBlogEngagementQueries";
import type { BlogModerationAuditLog } from "@ihp/shared";

const ACTION_LABELS: Record<string, string> = {
  created: "Comment Posted",
  ai_auto_remove: "Auto-Removed by AI",
  ea_delete: "Deleted by Enterprise Admin",
  sa_remove: "Removed by Super Admin",
  sa_restore: "Restored by Super Admin",
  sa_confirm_removal: "Removal Confirmed",
  sa_approve_held: "Approved Held Comment",
  ea_request_review: "EA Review Requested",
};

const ROLE_LABELS: Record<string, string> = {
  customer: "Customer",
  system: "System / AI",
  enterprise_admin: "Enterprise Admin",
  super_admin: "Super Admin",
};

function shortRef(id: string | null | undefined): string {
  if (!id) return "—";
  return id.length > 12 ? `#${id.slice(0, 8)}` : id;
}

const ACTION_COLORS: Record<string, string> = {
  created: "bg-teal-100 text-teal-800",
  ai_auto_remove: "bg-rose-100 text-rose-800",
  ea_delete: "bg-slate-200 text-slate-800",
  sa_remove: "bg-red-100 text-red-800",
  sa_restore: "bg-emerald-100 text-emerald-800",
  sa_confirm_removal: "bg-orange-100 text-orange-800",
  sa_approve_held: "bg-blue-100 text-blue-800",
  ea_request_review: "bg-amber-100 text-amber-800",
};

const ROLE_COLORS: Record<string, string> = {
  customer: "bg-sky-100 text-sky-800",
  system: "bg-gray-200 text-gray-800",
  enterprise_admin: "bg-blue-100 text-blue-800",
  super_admin: "bg-purple-100 text-purple-800",
};

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      <td className="px-4 py-3"><div className="h-4 w-28 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-24 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-32 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-36 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-48 rounded bg-[#e5eee9]" /></td>
    </tr>
  );
}

export default function PlatformBlogModerationHistoryScreen() {
  const [actorRole, setActorRole] = useState("all");
  const [postId, setPostId] = useState("");
  const [commentId, setCommentId] = useState("");
  const [page, setPage] = useState(1);

  const params = {
    actor_role: actorRole === "all" ? undefined : actorRole,
    post_id: postId || undefined,
    comment_id: commentId || undefined,
    page,
    pageSize: 20,
  };

  const query = useAdminBlogModerationHistoryQuery(params);
  const overviewQuery = useAdminBlogEngagementOverviewQuery({});
  const commentsLookupQuery = useAdminBlogCommentsQuery({ page: 1, pageSize: 100 });

  const postTitleById = useMemo(() => {
    const map = new Map<string, string>();
    const rows = (overviewQuery?.data?.items ?? overviewQuery?.data?.top_blogs ?? []) as any[];
    for (const row of rows) {
      const id = row?.id ?? row?.post_id ?? row?.blog_id;
      const title = row?.title ?? row?.blog_title;
      if (id && title) map.set(String(id), String(title));
    }
    return map;
  }, [overviewQuery?.data]);

  const commentById = useMemo(() => {
    const map = new Map<string, { content: string; postTitle?: string }>();
    for (const c of commentsLookupQuery?.data?.items ?? []) {
      map.set(c.id, { content: c.content, postTitle: c.post_title });
    }
    return map;
  }, [commentsLookupQuery?.data]);

  const items = query.data?.items ?? [];
  const pagination = query.data?.pagination;

  const resetFilters = () => {
    setActorRole("all");
    setPostId("");
    setCommentId("");
    setPage(1);
  };

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-[#dfe9e4] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-[#52736a]">
            Actor Role
            <select
              value={actorRole}
              onChange={(e) => {
                setActorRole(e.target.value);
                setPage(1);
              }}
              className="mt-1 block w-40 rounded-lg border border-[#dfe9e4] px-2 py-1.5 text-sm"
            >
              <option value="all">All</option>
              <option value="customer">Customer</option>
              <option value="system">System</option>
              <option value="enterprise_admin">Enterprise Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </label>

          <label className="text-xs font-semibold text-[#52736a]">
            Post ID
            <input
              value={postId}
              placeholder="Filter by post ID"
              onChange={(e) => {
                setPostId(e.target.value);
                setPage(1);
              }}
              className="mt-1 block w-44 rounded-lg border border-[#dfe9e4] px-2.5 py-1.5 text-sm"
            />
          </label>

          <label className="text-xs font-semibold text-[#52736a]">
            Comment ID
            <input
              value={commentId}
              placeholder="Filter by comment ID"
              onChange={(e) => {
                setCommentId(e.target.value);
                setPage(1);
              }}
              className="mt-1 block w-44 rounded-lg border border-[#dfe9e4] px-2.5 py-1.5 text-sm"
            />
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

      {query.isError && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load moderation history.
          <button
            type="button"
            onClick={() => query.refetch()}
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
              <th className="px-4 py-3 text-left">Timestamp</th>
              <th className="px-4 py-3 text-left">Action</th>
              <th className="px-4 py-3 text-left">Actor</th>
              <th className="px-4 py-3 text-left">Blog / Comment Ref</th>
              <th className="px-4 py-3 text-left">Reason</th>
            </tr>
          </thead>
          <tbody>
            {query.isLoading &&
              Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)}

            {!query.isLoading && items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#52736a]">
                  No moderation history entries match the current filters.
                </td>
              </tr>
            )}

            {!query.isLoading &&
              items.map((log: BlogModerationAuditLog) => {
                const commentMeta = commentById.get(log.comment_id);
                const resolvedPostTitle =
                  (log as any).post_title ??
                  commentMeta?.postTitle ??
                  postTitleById.get(log.post_id);
                const resolvedCommentText = (log as any).comment_content ?? commentMeta?.content;

                return (
                <tr key={log.id} className="border-t border-[#eef3f0]">
                  <td className="px-4 py-3 text-[#35544b] whitespace-nowrap">{formatDateTime(log.created_at)}</td>
                  <td className="px-4 py-3">
                    <span
                      data-action={log.action}
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${ACTION_COLORS[log.action] ?? "bg-gray-100 text-gray-800"}`}
                    >
                      {ACTION_LABELS[log.action] ?? log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {log.actor_name && <span className="text-sm font-medium text-[#06201c]">{log.actor_name}</span>}
                      <span
                        data-role={log.actor_role}
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${ROLE_COLORS[log.actor_role] ?? "bg-gray-100 text-gray-800"}`}
                      >
                        {ROLE_LABELS[log.actor_role] ?? log.actor_role}
                      </span>
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-[#35544b]">
                    <div className="truncate font-semibold text-[#06201c]" title={log.post_id}>
                      {resolvedPostTitle ?? `Blog ${shortRef(log.post_id)}`}
                    </div>
                    <div className="mt-0.5 truncate text-[#52736a]" title={resolvedCommentText ?? log.comment_id}>
                      {resolvedCommentText ? `“${resolvedCommentText}”` : `Comment ${shortRef(log.comment_id)}`}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#35544b]">{log.reason || "—"}</td>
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
    </section>
  );
}