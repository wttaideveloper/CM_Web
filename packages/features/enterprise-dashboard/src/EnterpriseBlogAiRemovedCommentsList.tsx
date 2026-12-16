"use client";

import { useState } from "react";
import type { BlogComment } from "@ihp/shared";
import {
  useMyBlogCommentsQuery,
  useRequestBlogCommentReviewMutation,
} from "./useBlogQueries";

export interface EnterpriseBlogAiRemovedCommentsListProps {
  postId: string;
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

function CommentSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-full bg-[#e5eee9]" />
        <div className="space-y-2">
          <div className="h-3.5 w-28 rounded bg-[#e5eee9]" />
          <div className="h-3 w-20 rounded bg-[#e5eee9]" />
        </div>
      </div>
      <div className="mt-3 space-y-2">
        <div className="h-3.5 w-full rounded bg-[#e5eee9]" />
        <div className="h-3.5 w-3/4 rounded bg-[#e5eee9]" />
      </div>
    </div>
  );
}

export default function EnterpriseBlogAiRemovedCommentsList({
  postId,
}: EnterpriseBlogAiRemovedCommentsListProps) {
  const [page, setPage] = useState(1);
  const [selectedComment, setSelectedComment] = useState<BlogComment | null>(null);
  const [reason, setReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const commentsQuery = useMyBlogCommentsQuery(postId, {
    filter: "removed_by_ai",
    page,
    pageSize: 20,
  });
  const reviewMutation = useRequestBlogCommentReviewMutation(postId);

  const items = commentsQuery.data?.items ?? [];
  const pagination = commentsQuery.data?.pagination;

  const openModal = (comment: BlogComment) => {
    setSelectedComment(comment);
    setReason("");
    setModalError(null);
  };

  const closeModal = () => {
    if (reviewMutation.isPending) return;
    setSelectedComment(null);
    setReason("");
    setModalError(null);
  };

  const handleSubmit = async () => {
    if (!selectedComment) return;
    if (!reason.trim()) {
      setModalError("A reason is required.");
      return;
    }
    setModalError(null);
    try {
      await reviewMutation.mutateAsync({
        commentId: selectedComment.id,
        reason: reason.trim(),
      });
      setSelectedComment(null);
      setReason("");
      setSuccessBanner("Review request submitted to Super Admin.");
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to submit review request.");
    }
  };

  if (commentsQuery.isLoading) {
    return (
      <section className="space-y-3" aria-label="AI removed comments loading">
        <CommentSkeleton />
        <CommentSkeleton />
      </section>
    );
  }

  if (commentsQuery.isError) {
    return (
      <section className="space-y-3" aria-label="AI removed comments error">
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load AI-removed comments.
          <button
            type="button"
            onClick={() => commentsQuery.refetch()}
            className="ml-2 font-semibold underline hover:text-red-800"
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section
        className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#dfe9e4] bg-[#f8fafc] px-6 py-12 text-center"
        aria-label="No AI removed comments"
      >
        <h3 className="text-sm font-semibold text-[#06201c]">No comments have been removed by AI on this blog.</h3>
      </section>
    );
  }

  return (
    <section className="space-y-4" aria-label="AI removed comments">
      {successBanner && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          {successBanner}
        </div>
      )}

      <ul className="space-y-3" role="list">
        {items.map((comment) => {
          const initial = comment.user_display_name?.[0]?.toUpperCase() ?? "U";
          return (
            <li
              key={comment.id}
              className="rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e6f2ee] text-sm font-bold text-[#1f6a58]"
                    aria-hidden="true"
                  >
                    {initial}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#06201c] select-text">
                      {comment.user_display_name}
                    </p>
                    <time dateTime={comment.created_at} className="text-xs text-[#52736a]">
                      {formatDateTime(comment.created_at)}
                    </time>
                  </div>
                </div>

                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                  Removed by AI
                </span>
              </div>

              <p className="mt-3 text-sm text-[#2b4c44] whitespace-pre-wrap break-words leading-relaxed">
                {comment.content}
              </p>

              <div className="mt-3 rounded-xl border border-[#e8eef0] bg-[#f8fafc] p-3 text-xs text-[#52736a]">
                <p className="font-semibold text-[#35544b]">AI removal details</p>
                <p className="mt-1">{comment.ai_reason || "Content flagged by automated AI moderation"}</p>
                <p className="mt-1">Removed {formatDateTime(comment.updated_at || comment.created_at)}</p>
              </div>

              <div className="mt-3">
                {comment.review_requested_by_ea ? (
                  <span
                    title="Review request submitted to Super Admin"
                    className="inline-flex cursor-not-allowed items-center rounded-lg border border-[#dfe9e4] bg-[#f1f6f3] px-2.5 py-1.5 text-xs font-semibold text-[#52736a]"
                  >
                    Review Requested
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openModal(comment)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#1f6a58] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1f6a58] transition-colors hover:bg-[#e8f6ee]"
                  >
                    Request Review
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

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

      {selectedComment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-review-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-xl">
            <h2 id="request-review-title" className="text-lg font-bold text-[#06201c]">
              Request Comment Review
            </h2>
            <p className="mt-2 text-sm text-[#52736a]">
              Explain why this comment should be reviewed by a Super Admin for potential restoration.
            </p>

            <blockquote className="mt-4 rounded-xl border border-[#e8eef0] bg-[#f8fafc] p-3 text-sm text-[#2b4c44]">
              “{selectedComment.content}”
            </blockquote>

            <label className="mt-4 block text-xs font-bold uppercase tracking-wider text-[#52736a]">
              Reason
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                placeholder="Provide context or reason for appeal (mandatory)..."
                className="mt-1 w-full rounded-xl border border-[#dfe9e4] p-3 text-sm text-[#06201c] focus:outline-none focus:ring-2 focus:ring-[#1f6a58]"
                rows={4}
              />
            </label>
            <div className="mt-1 text-right text-xs text-[#52736a]">{reason.length}/500</div>

            {modalError && (
              <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {modalError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={reviewMutation.isPending}
                className="rounded-xl border border-[#dfe9e4] px-4 py-2 text-sm font-semibold text-[#52736a] hover:bg-[#f1f6f3] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!reason.trim() || reviewMutation.isPending}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#175245] disabled:opacity-50"
              >
                {reviewMutation.isPending && (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                )}
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}