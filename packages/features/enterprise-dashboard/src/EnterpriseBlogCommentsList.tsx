"use client";

import { useState } from "react";
import type { BlogComment } from "@ihp/shared";
import { BlogConfirmationModal } from "./BlogConfirmationModal";
import { useDeleteMyBlogCommentMutation, useMyBlogCommentsQuery } from "./useBlogQueries";

export interface EnterpriseBlogCommentsListProps {
  postId: string;
}

const TRASH_ICON = (
  <svg
    viewBox="0 0 24 24"
    className="h-3.5 w-3.5"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
);

const EMPTY_COMMENTS_ICON = (
  <svg
    viewBox="0 0 24 24"
    className="h-10 w-10 text-[#7f9d94]"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

function CommentSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-[#e5eee9]" />
          <div className="space-y-1.5">
            <div className="h-3.5 w-28 rounded bg-[#e5eee9]" />
            <div className="h-3 w-20 rounded bg-[#e5eee9]" />
          </div>
        </div>
        <div className="h-7 w-16 rounded-lg bg-[#e5eee9]" />
      </div>
      <div className="mt-3.5 space-y-2">
        <div className="h-3.5 w-full rounded bg-[#e5eee9]" />
        <div className="h-3.5 w-3/4 rounded bg-[#e5eee9]" />
      </div>
    </div>
  );
}

export function EnterpriseBlogCommentsList({ postId }: EnterpriseBlogCommentsListProps) {
  const [commentToDelete, setCommentToDelete] = useState<BlogComment | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const commentsQuery = useMyBlogCommentsQuery(postId, { filter: "active" });
  const deleteMutation = useDeleteMyBlogCommentMutation(postId);

  const approvedComments = (commentsQuery.data?.items ?? []).filter((c) => c.status === "published");

  const handleConfirmDelete = async () => {
    if (!commentToDelete) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(commentToDelete.id);
      setCommentToDelete(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete comment. Please try again.");
    }
  };

  if (commentsQuery.isLoading) {
    return (
      <section className="space-y-3" aria-label="Approved comments loading">
        <CommentSkeleton />
        <CommentSkeleton />
        <CommentSkeleton />
      </section>
    );
  }

  if (commentsQuery.isError) {
    return (
      <section className="space-y-3" aria-label="Approved comments error">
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
      </section>
    );
  }

  if (approvedComments.length === 0) {
    return (
      <section
        className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#dfe9e4] bg-[#f8fafc] px-6 py-12 text-center"
        aria-label="No comments"
      >
        {EMPTY_COMMENTS_ICON}
        <h3 className="mt-3 text-sm font-semibold text-[#06201c]">No comments yet</h3>
        <p className="mt-1 text-xs text-[#52736a] max-w-sm">
          When customers comment on this published blog post, approved comments will appear here.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3" aria-label="Approved comments">
      {deleteError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {deleteError}
        </div>
      )}

      <ul className="space-y-3" role="list">
        {approvedComments.map((comment) => {
          const initial = comment.user_display_name?.[0]?.toUpperCase() ?? "U";

          return (
            <li
              key={comment.id}
              className="rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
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
                    {/* Zero social exposure: plain text, non-clickable, no link */}
                    <p className="text-sm font-semibold text-[#06201c] select-text">
                      {comment.user_display_name}
                    </p>
                    <time dateTime={comment.created_at} className="text-xs text-[#52736a]">
                      {formatDateTime(comment.created_at)}
                    </time>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setCommentToDelete(comment);
                  }}
                  aria-label={`Delete comment from ${comment.user_display_name}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 hover:border-red-300 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1"
                >
                  {TRASH_ICON}
                  <span>Delete</span>
                </button>
              </div>

              <div className="mt-3 text-sm text-[#2b4c44] whitespace-pre-wrap break-words leading-relaxed pl-13">
                {comment.content}
              </div>
            </li>
          );
        })}
      </ul>

      <BlogConfirmationModal
        isOpen={Boolean(commentToDelete)}
        title="Delete Comment"
        message="Delete this comment? It will be removed from your blog."
        confirmLabel="Delete Comment"
        cancelLabel="Cancel"
        destructive
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleteMutation.isPending) {
            setCommentToDelete(null);
          }
        }}
      />
    </section>
  );
}

export default EnterpriseBlogCommentsList;
