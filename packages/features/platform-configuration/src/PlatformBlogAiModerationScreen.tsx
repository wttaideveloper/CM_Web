"use client";

import { useEffect, useMemo, useState } from "react";
import { getPlatformEnterprises } from "@ihp/platform-enterprises";
import {
  useAdminBlogAiModerationQueueQuery,
  useRemoveAdminBlogCommentMutation,
  useRestoreAdminBlogCommentMutation,
} from "./usePlatformBlogEngagementQueries";
import type { BlogComment } from "@ihp/shared";

const TABS = [
  { id: "awaiting_review", label: "Awaiting Review" },
  { id: "customer_reports", label: "Customer Reports" },
  { id: "ea_requests", label: "EA Requests" },
  { id: "ai_failures", label: "AI Failures" },
  { id: "auto_removed", label: "Auto-Removed" },
  { id: "manually_removed", label: "Manually Removed" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

function statusBadge(status: string) {
  const colors: Record<string, string> = {
    published: "bg-emerald-100 text-emerald-800",
    held_for_review: "bg-amber-100 text-amber-800",
    removed_by_ai: "bg-rose-100 text-rose-800",
    removed_by_enterprise_admin: "bg-slate-200 text-slate-800",
    removed_by_super_admin: "bg-slate-200 text-slate-800",
    pending_moderation: "bg-blue-100 text-blue-800",
  };
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${colors[status] ?? "bg-gray-100 text-gray-800"}`}>
      {status}
    </span>
  );
}

export default function PlatformBlogAiModerationScreen() {
  const [activeTab, setActiveTab] = useState<TabId>("auto_removed");
  const [enterpriseId, setEnterpriseId] = useState("");
  const [page, setPage] = useState(1);
  const [selectedCommentId, setSelectedCommentId] = useState<string | null>(null);

  const [removeTarget, setRemoveTarget] = useState<BlogComment | null>(null);
  const [removeReason, setRemoveReason] = useState("");
  const [removeError, setRemoveError] = useState<string | null>(null);

  const [restoreTarget, setRestoreTarget] = useState<BlogComment | null>(null);
  const [restoreReason, setRestoreReason] = useState("");
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const [enterprises, setEnterprises] = useState<any[]>([]);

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

  const queryParams = useMemo(
    () => ({
      tab: activeTab,
      enterprise_id: enterpriseId || undefined,
      page,
      pageSize: 20,
    }),
    [activeTab, enterpriseId, page],
  );

  const queueQuery = useAdminBlogAiModerationQueueQuery(queryParams);
  const removeMutation = useRemoveAdminBlogCommentMutation();
  const restoreMutation = useRestoreAdminBlogCommentMutation();

  const items = queueQuery.data?.items ?? [];
  const pagination = queueQuery.data?.pagination;

  const selectedComment = useMemo(() => {
    if (items.length === 0) return null;
    return items.find((item) => item.id === selectedCommentId) ?? items[0] ?? null;
  }, [items, selectedCommentId]);

  const advanceSelectionAfterAction = (actedId: string) => {
    const remaining = items.filter((item) => item.id !== actedId);
    setSelectedCommentId(remaining[0]?.id ?? null);
  };

  const isRestoreMandatory = restoreTarget?.status === "removed_by_ai";

  const handleRemove = async () => {
    if (!removeTarget) return;
    if (!removeReason.trim()) {
      setRemoveError("A reason is required.");
      return;
    }
    setRemoveError(null);
    try {
      await removeMutation.mutateAsync({
        commentId: removeTarget.id,
        reason: removeReason.trim(),
      });
      advanceSelectionAfterAction(removeTarget.id);
      setRemoveTarget(null);
      setRemoveReason("");
    } catch (err) {
      setRemoveError(err instanceof Error ? err.message : "Failed to remove comment.");
    }
  };

  const handleRestore = async () => {
    if (!restoreTarget) return;
    if (isRestoreMandatory && !restoreReason.trim()) {
      setRestoreError("A non-empty reason is required.");
      return;
    }
    setRestoreError(null);
    try {
      await restoreMutation.mutateAsync({
        commentId: restoreTarget.id,
        reason: restoreReason.trim() || "Restored",
        currentStatus: restoreTarget.status,
      });
      advanceSelectionAfterAction(restoreTarget.id);
      setRestoreTarget(null);
      setRestoreReason("");
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : "Failed to restore comment.");
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfe9e4] bg-white px-4 py-3 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-[#06201c]">AI Moderation &amp; Triage Inbox</h2>
          <p className="text-xs text-[#52736a]">Select a queue on the left, triage comments in the middle, and inspect signals on the right.</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-[#52736a]">
          Enterprise
          <select
            value={enterpriseId}
            onChange={(e) => {
              setEnterpriseId(e.target.value);
              setPage(1);
              setSelectedCommentId(null);
            }}
            className="rounded-lg border border-[#dfe9e4] bg-white px-2.5 py-1.5 text-xs text-[#06201c]"
          >
            <option value="">All enterprises</option>
            {enterprises.map((ent: any) => (
              <option key={ent.id ?? ent.enterprise_id} value={ent.id ?? ent.enterprise_id}>
                {ent.name ?? ent.enterprise_name ?? ent.id}
              </option>
            ))}
          </select>
        </label>
      </div>

      {queueQuery.isError && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load moderation queue.
          <button type="button" onClick={() => queueQuery.refetch()} className="ml-2 font-semibold underline hover:text-red-800">
            Retry
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* LEFT RAIL: QUEUES */}
        <aside className="lg:col-span-3">
          <div className="rounded-2xl border border-[#dfe9e4] bg-white p-2 shadow-sm space-y-1" role="tablist" aria-label="AI moderation queues" aria-orientation="vertical">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPage(1);
                    setSelectedCommentId(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition-colors ${
                    isActive
                      ? "bg-[#1f6a58] text-white shadow-sm"
                      : "text-[#52736a] hover:bg-[#f5fbf7] hover:text-[#06201c]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {isActive && pagination?.total !== undefined && (
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold text-white">
                      {pagination.total}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* MIDDLE COLUMN: COMMENT CARDS */}
        <div className="lg:col-span-4 space-y-3">
          <div className="rounded-2xl border border-[#dfe9e4] bg-white p-3 shadow-sm space-y-2">
            {queueQuery.isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="animate-pulse rounded-xl border border-[#eef3f0] p-3 space-y-2">
                  <div className="h-3.5 w-3/4 rounded bg-[#e5eee9]" />
                  <div className="h-3 w-full rounded bg-[#e5eee9]" />
                  <div className="h-3 w-1/2 rounded bg-[#e5eee9]" />
                </div>
              ))}

            {!queueQuery.isLoading && items.length === 0 && (
              <div className="py-10 text-center text-sm text-[#52736a]">
                No comments in this queue.
              </div>
            )}

            {!queueQuery.isLoading &&
              items.map((comment: BlogComment) => {
                const isSelected = selectedComment?.id === comment.id;
                return (
                  <button
                    key={comment.id}
                    type="button"
                    onClick={() => setSelectedCommentId(comment.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                      isSelected
                        ? "border-[#1f6a58] bg-[#f4faf7] ring-1 ring-[#1f6a58]"
                        : "border-[#eef3f0] bg-white hover:border-[#b6dfce] hover:bg-[#fbfdfc]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-xs font-bold text-[#06201c]">{comment.post_title}</p>
                      {statusBadge(comment.status)}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-[#35544b]">{comment.content}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7f9d94]">
                      <span className="truncate">
                        {comment.enterprise_name ? `${comment.enterprise_name} · ` : ""}{comment.user_display_name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(comment.reports_count ?? 0) > 0 && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                            {comment.reports_count} report(s)
                          </span>
                        )}
                        {comment.review_requested_by_ea && (
                          <span className="rounded bg-purple-100 px-1.5 py-0.5 font-semibold text-purple-800">
                            EA Contested
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>

          {pagination && pagination.total_pages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-[#dfe9e4] bg-white px-3 py-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[#dfe9e4] px-3 py-1 text-xs font-semibold text-[#1f6a58] disabled:opacity-50"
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
                className="rounded-lg border border-[#dfe9e4] px-3 py-1 text-xs font-semibold text-[#1f6a58] disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: PERSISTENT DETAIL INSPECTOR */}
        <div className="lg:col-span-5">
          {selectedComment ? (
            <div className="sticky top-6 rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[#edf3f0] pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#7f9d94]">Comment Inspector</span>
                  <h3 className="mt-0.5 text-base font-bold text-[#06201c]">{selectedComment.post_title}</h3>
                  <p className="mt-0.5 text-xs text-[#52736a]">
                    {selectedComment.enterprise_name || "Enterprise"} · By {selectedComment.user_display_name} · {formatDateTime(selectedComment.created_at)}
                  </p>
                </div>
                {statusBadge(selectedComment.status)}
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#7f9d94]">Submitted Comment</p>
                <div className="mt-1.5 rounded-xl border border-[#edf3f0] bg-[#f8fbf9] p-3.5 text-sm leading-relaxed text-[#06201c]">
                  {selectedComment.content}
                </div>
              </div>

              <div className="rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-4 space-y-2.5 text-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#52736a]">AI &amp; Moderation Signals</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[#7f9d94]">AI Status</span>
                    <p className="mt-0.5 font-semibold text-[#06201c]">{selectedComment.ai_status}</p>
                  </div>
                  <div>
                    <span className="text-[#7f9d94]">AI Category</span>
                    <p className="mt-0.5 font-semibold text-[#06201c]">{selectedComment.ai_category || "—"}</p>
                  </div>
                  <div>
                    <span className="text-[#7f9d94]">AI Confidence</span>
                    <p className="mt-0.5 font-semibold text-[#06201c]">
                      {typeof selectedComment.ai_confidence_score === "number"
                        ? `${Math.round(selectedComment.ai_confidence_score * 100)}%`
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#7f9d94]">Customer Reports</span>
                    <p className="mt-0.5 font-semibold text-[#06201c]">{selectedComment.reports_count ?? 0}</p>
                  </div>
                </div>
                {selectedComment.ai_reason && (
                  <div className="pt-1 border-t border-[#edf3f0]">
                    <span className="text-[#7f9d94]">AI Reason</span>
                    <p className="mt-0.5 font-medium text-[#06201c]">{selectedComment.ai_reason}</p>
                  </div>
                )}
              </div>

              {selectedComment.ea_review_reason && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs">
                  <p className="font-bold text-amber-900">Enterprise Admin Review Request</p>
                  <p className="mt-1 text-amber-800">{selectedComment.ea_review_reason}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#edf3f0] pt-4">
                {selectedComment.status !== "removed_by_ai" && selectedComment.status !== "removed_by_super_admin" && (
                  <button
                    type="button"
                    onClick={() => {
                      setRemoveTarget(selectedComment);
                      setRemoveReason("");
                      setRemoveError(null);
                    }}
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                  >
                    Confirm Violation / Remove
                  </button>
                )}
                {(selectedComment.status === "removed_by_ai" || selectedComment.status === "removed_by_super_admin" || selectedComment.status === "held_for_review") && (
                  <button
                    type="button"
                    onClick={() => {
                      setRestoreTarget(selectedComment);
                      setRestoreReason("");
                      setRestoreError(null);
                    }}
                    className="rounded-xl bg-[#1f6a58] px-4 py-2 text-xs font-bold text-white hover:bg-[#175245]"
                  >
                    Approve / Restore
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-[#dfe9e4] bg-[#fbfdfc] p-6 text-center text-sm text-[#52736a]">
              Select a comment from the queue to inspect AI signals and take moderation action.
            </div>
          )}
        </div>
      </div>

      {removeTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-[#06201c]">Remove Comment</h2>
            <p className="mt-2 text-sm text-[#52736a]">
              Provide a moderation reason for removing this comment. This action is logged in the audit trail.
            </p>
            <textarea
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
              maxLength={500}
              placeholder="Reason for removal"
              className="mt-4 w-full rounded-xl border border-[#dfe9e4] p-3 text-sm"
              rows={4}
            />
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
              {isRestoreMandatory ? "A reason is required to restore an AI-removed comment." : "Optionally provide a reason."}
            </p>
            <textarea
              value={restoreReason}
              onChange={(e) => setRestoreReason(e.target.value)}
              maxLength={500}
              placeholder="Reason"
              className="mt-4 w-full rounded-xl border border-[#dfe9e4] p-3 text-sm"
              rows={4}
            />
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
                disabled={(isRestoreMandatory && !restoreReason.trim()) || restoreMutation.isPending}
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
