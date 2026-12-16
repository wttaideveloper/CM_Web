"use client";

import { useState } from "react";
import EnterpriseBlogCommentsList from "./EnterpriseBlogCommentsList";
import EnterpriseBlogAiRemovedCommentsList from "./EnterpriseBlogAiRemovedCommentsList";
import { useMyBlogEngagementQuery } from "./useBlogQueries";

type EnterpriseBlogEngagementTabProps = {
  post: { id: string };
  isEngagementEligible?: boolean;
};

const HEART_ICON = (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
    <path d="M12 21s-7.5-4.6-9.6-9.1C.7 8.5 2.3 5 5.6 5c2 0 3.3 1.1 4.1 2.4C10.5 6.1 11.8 5 13.8 5c3.3 0 4.9 3.5 3.2 6.9C19.5 16.4 12 21 12 21z" />
  </svg>
);

const COMMENT_ICON = (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
    <path d="M4 4h16v12H7l-3 3V4z" />
  </svg>
);

const BOOKMARK_ICON = (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
    <path d="M6 3h12v18l-6-4-6 4V3z" />
  </svg>
);

function StatCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${accent}`}>
          {icon}
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#52736a]">{label}</p>
          <p className="mt-1 text-2xl font-bold text-[#06201c]">{value}</p>
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-[#e5eee9]" />
        <div className="space-y-2">
          <div className="h-3 w-20 rounded bg-[#e5eee9]" />
          <div className="h-6 w-12 rounded bg-[#e5eee9]" />
        </div>
      </div>
    </div>
  );
}

export default function EnterpriseBlogEngagementTab({
  post,
  isEngagementEligible = true,
}: EnterpriseBlogEngagementTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<"comments" | "ai_removed">("comments");
  const engagementQuery = useMyBlogEngagementQuery(post.id, isEngagementEligible);

  if (engagementQuery.isLoading) {
    return (
      <section className="space-y-4" aria-label="Blog engagement">
        <div className="grid gap-4 sm:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="animate-pulse rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-sm">
          <div className="h-4 w-32 rounded bg-[#e5eee9]" />
        </div>
      </section>
    );
  }

  if (engagementQuery.isError) {
    return (
      <section className="space-y-4" aria-label="Blog engagement">
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load engagement stats.
          <button
            type="button"
            onClick={() => engagementQuery.refetch()}
            className="ml-2 font-semibold underline"
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  const data = engagementQuery.data;

  return (
    <section className="space-y-6" aria-label="Blog engagement">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Likes"
          value={data?.likes_count ?? 0}
          icon={HEART_ICON}
          accent="bg-rose-100 text-rose-600"
        />
        <StatCard
          label="Total Comments"
          value={data?.comments_count ?? 0}
          icon={COMMENT_ICON}
          accent="bg-sky-100 text-sky-600"
        />
        <StatCard
          label="Total Wishlist Saves"
          value={data?.wishlist_count ?? 0}
          icon={BOOKMARK_ICON}
          accent="bg-amber-100 text-amber-600"
        />
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[#dfe9e4] pb-2" role="tablist" aria-label="Comments moderation views">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === "comments"}
            onClick={() => setActiveSubTab("comments")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeSubTab === "comments"
                ? "bg-[#1f6a58] text-white shadow-sm"
                : "text-[#52736a] hover:bg-[#edf3f0] hover:text-[#06201c]"
            }`}
          >
            Published Comments
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === "ai_removed"}
            onClick={() => setActiveSubTab("ai_removed")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeSubTab === "ai_removed"
                ? "bg-[#1f6a58] text-white shadow-sm"
                : "text-[#52736a] hover:bg-[#edf3f0] hover:text-[#06201c]"
            }`}
          >
            Removed by AI
          </button>
        </div>

        {activeSubTab === "comments" ? (
          <EnterpriseBlogCommentsList postId={post.id} />
        ) : (
          <EnterpriseBlogAiRemovedCommentsList postId={post.id} />
        )}
      </div>
    </section>
  );
}