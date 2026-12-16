"use client";

import { useAdminBlogEngagementDetailsQuery } from "./usePlatformBlogEngagementQueries";

interface Props {
  postId: string;
  onBack?: () => void;
  onManageComments?: (postId: string) => void;
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wider text-[#52736a]">{label}</p>
      <p className="mt-2 text-2xl font-bold text-[#06201c]">{value}</p>
    </div>
  );
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

export default function PlatformBlogEngagementDetailsScreen({
  postId,
  onBack,
  onManageComments,
}: Props) {
  const detailsQuery = useAdminBlogEngagementDetailsQuery(postId);

  if (detailsQuery.isLoading) {
    return (
      <section className="space-y-4" aria-label="Engagement details loading">
        <div className="h-8 w-64 animate-pulse rounded bg-[#e5eee9]" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#e5eee9]" />
          ))}
        </div>
      </section>
    );
  }

  if (detailsQuery.isError) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Unable to load engagement details.
        <button
          type="button"
          onClick={() => detailsQuery.refetch()}
          className="ml-2 font-semibold underline hover:text-red-800"
        >
          Retry
        </button>
      </div>
    );
  }

  const data = detailsQuery.data;
  const post = data?.post ?? {};
  const engagement = (data?.engagement ?? {}) as any;
  const recentComments = data?.recent_comments ?? [];

  const isUnavailable =
    !detailsQuery.isLoading &&
    !detailsQuery.isError &&
    ((!post || (!post.id && !post.title)) ||
      (post.status && post.status !== "published"));

  if (isUnavailable) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        This blog is no longer available.
        <button
          type="button"
          onClick={onBack}
          className="ml-2 font-semibold underline"
        >
          Back
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#06201c]">{post.title ?? "Blog"}</h2>
          <p className="mt-1 text-sm text-[#52736a]">
            {post.enterprise_name ?? post.business_name ?? "—"} · Published {formatDateTime(post.published_at)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onManageComments?.(postId)}
            className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white hover:bg-[#175245]"
          >
            Manage Comments
          </button>
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-[#dfe9e4] px-4 py-2 text-sm font-semibold text-[#52736a] hover:bg-[#f1f6f3]"
          >
            Back
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Likes" value={engagement.likes_count ?? 0} />
        <StatCard label="Total Comments" value={engagement.comments_count ?? 0} />
        <StatCard label="Total Wishlist Saves" value={engagement.wishlist_count ?? 0} />
      </div>

      <div className="rounded-2xl border border-[#dfe9e4] bg-white p-6 shadow-sm">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#52736a]">Recent comments</h3>
        {recentComments.length === 0 ? (
          <p className="mt-3 text-sm text-[#52736a]">No recent comments.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {recentComments.map((comment: any) => {
              const initial = comment.user_display_name?.[0]?.toUpperCase() ?? "U";
              return (
                <li key={comment.id} className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e6f2ee] text-xs font-bold text-[#1f6a58]">
                    {initial}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#06201c]">{comment.user_display_name}</p>
                    <p className="text-sm text-[#35544b]">{comment.content}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}