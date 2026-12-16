"use client";

import { useEffect, useMemo, useState } from "react";
import { getPlatformEnterprises } from "@ihp/platform-enterprises";
import {
  useAdminBlogEngagementOverviewQuery,
} from "./usePlatformBlogEngagementQueries";
import type { AdminBlogEngagementOverviewParams } from "@ihp/shared";

interface Props {
  onSelectPost?: (postId: string) => void;
  onOpenModeration?: () => void;
}

function StatCard({ label, value, onClick }: { label: string; value: number; onClick?: () => void }) {
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded-2xl border border-[#dfe9e4] bg-white p-5 text-left shadow-sm transition hover:border-[#1f6a58] hover:bg-[#f8fbf9]"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-[#52736a]">{label}</p>
        <div className="mt-2 flex items-baseline justify-between">
          <p className="text-2xl font-bold text-[#06201c]">{value}</p>
          <span className="text-xs font-semibold text-[#1f6a58]">Triage →</span>
        </div>
      </button>
    );
  }
  return (
    <div className="rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wider text-[#52736a]">{label}</p>
      <p className="mt-2 text-2xl font-bold text-[#06201c]">{value}</p>
    </div>
  );
}

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      <td className="px-4 py-3"><div className="h-4 w-40 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-24 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-8 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-8 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-4 w-8 rounded bg-[#e5eee9]" /></td>
      <td className="px-4 py-3"><div className="h-8 w-20 rounded bg-[#e5eee9]" /></td>
    </tr>
  );
}

export default function PlatformBlogEngagementOverviewScreen({ onSelectPost, onOpenModeration }: Props) {
  const [enterpriseId, setEnterpriseId] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [commentStatus, setCommentStatus] = useState("all");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const params: AdminBlogEngagementOverviewParams = useMemo(() => ({
    enterprise_id: enterpriseId || undefined,
    search: debouncedSearch || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    comment_status: commentStatus === "all" ? undefined : commentStatus,
  }), [enterpriseId, debouncedSearch, dateFrom, dateTo, commentStatus]);

  const overviewQuery = useAdminBlogEngagementOverviewQuery(params);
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

  const totals = overviewQuery.data?.totals ?? {};
  const topBlogs = (overviewQuery.data?.items ?? overviewQuery.data?.top_blogs ?? []) as any[];

  const resetFilters = () => {
    setEnterpriseId("");
    setSearchInput("");
    setDebouncedSearch("");
    setDateFrom("");
    setDateTo("");
    setCommentStatus("all");
  };

  return (
    <section className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total Published Blogs" value={Number(totals.blogs ?? totals.total_published_blogs ?? totals.published_blogs ?? topBlogs.length ?? 0)} />
        <StatCard label="Total Likes" value={Number(totals.likes ?? totals.total_likes ?? 0)} />
        <StatCard label="Total Comments" value={Number(totals.comments ?? totals.total_comments ?? 0)} />
        <StatCard label="Active AI Removals" value={Number(totals.ai_removed ?? totals.active_ai_removals ?? totals.ai_removals ?? 0)} />
        <StatCard
          label="Pending Reviews"
          value={Number(totals.awaiting_review ?? totals.ea_requests ?? totals.pending_reviews ?? totals.pending ?? 0)}
          onClick={onOpenModeration}
        />
      </div>

      <div className="rounded-2xl border border-[#dfe9e4] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-[#52736a]">
            Enterprise
            <select
              value={enterpriseId}
              onChange={(e) => setEnterpriseId(e.target.value)}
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
            Blog Title
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title"
              className="mt-1 block w-48 rounded-lg border border-[#dfe9e4] px-2 py-1.5 text-sm"
            />
          </label>

          <label className="text-xs font-semibold text-[#52736a]">
            Date From
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="mt-1 block rounded-lg border border-[#dfe9e4] px-2 py-1.5 text-sm"
            />
          </label>

          <label className="text-xs font-semibold text-[#52736a]">
            Date To
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="mt-1 block rounded-lg border border-[#dfe9e4] px-2 py-1.5 text-sm"
            />
          </label>

          <label className="text-xs font-semibold text-[#52736a]">
            Comment Status
            <select
              value={commentStatus}
              onChange={(e) => setCommentStatus(e.target.value)}
              className="mt-1 block rounded-lg border border-[#dfe9e4] px-2 py-1.5 text-sm"
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="removed_by_ai">Removed by AI</option>
            </select>
          </label>

          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#dfe9e4] px-3 py-1.5 text-sm font-semibold text-[#1f6a58] hover:bg-[#f1f6f3]"
          >
            Reset
          </button>
        </div>
      </div>

      {overviewQuery.isError && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load engagement overview.
          <button
            type="button"
            onClick={() => overviewQuery.refetch()}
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
              <th className="px-4 py-3 text-left">Likes</th>
              <th className="px-4 py-3 text-left">Comments</th>
              <th className="px-4 py-3 text-left">Wishlist Saves</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {overviewQuery.isLoading &&
              Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)}

            {!overviewQuery.isLoading && topBlogs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-[#52736a]">
                  No published blogs match the current filters.
                </td>
              </tr>
            )}

            {!overviewQuery.isLoading &&
              topBlogs.map((blog: any, index: number) => {
                const targetPostId = blog.id ?? blog.post_id ?? blog.blog_id;
                return (
                <tr key={targetPostId ?? index} className="border-t border-[#eef3f0]">
                  <td className="px-4 py-3 font-semibold text-[#06201c]">{blog.title ?? blog.blog_title ?? "Untitled"}</td>
                  <td className="px-4 py-3 text-[#35544b]">{blog.enterprise_name ?? blog.business_name ?? blog.enterprise ?? "—"}</td>
                  <td className="px-4 py-3 text-[#35544b]">{blog.likes_count ?? 0}</td>
                  <td className="px-4 py-3 text-[#35544b]">{blog.comments_count ?? 0}</td>
                  <td className="px-4 py-3 text-[#35544b]">{blog.wishlist_count ?? 0}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={!targetPostId}
                      onClick={() => targetPostId && onSelectPost?.(targetPostId)}
                      className="rounded-lg border border-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] hover:bg-[#e8f6ee] disabled:opacity-50"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </section>
  );
}