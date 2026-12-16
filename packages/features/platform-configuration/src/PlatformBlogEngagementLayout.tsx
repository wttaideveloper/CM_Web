"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PlatformBlogEngagementOverviewScreen from "./PlatformBlogEngagementOverviewScreen";
import PlatformBlogEngagementDetailsScreen from "./PlatformBlogEngagementDetailsScreen";
import PlatformBlogCommentManagementScreen from "./PlatformBlogCommentManagementScreen";
import PlatformBlogAiModerationScreen from "./PlatformBlogAiModerationScreen";
import PlatformBlogModerationHistoryScreen from "./PlatformBlogModerationHistoryScreen";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "comments", label: "Manage Comments" },
  { id: "moderation", label: "AI Moderation" },
  { id: "history", label: "Audit History" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function PlatformBlogEngagementLayout() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<TabId>(
    (searchParams.get("tab") as TabId) ?? "overview",
  );
  const [selectedPostId, setSelectedPostId] = useState<string | null>(
    searchParams.get("blog_id"),
  );

  useEffect(() => {
    const nextTab = (searchParams.get("tab") as TabId) ?? "overview";
    const nextBlogId = searchParams.get("blog_id");
    setActiveTab(nextTab);
    setSelectedPostId(nextBlogId);
  }, [searchParams]);

  const updateUrl = (tab: TabId, blogId: string | null) => {
    const params = new URLSearchParams();
    params.set("tab", tab);
    if (blogId) params.set("blog_id", blogId);
    router.replace(`/blog-engagement?${params.toString()}`);
  };

  const handleSelectPost = (postId: string) => {
    setSelectedPostId(postId);
    updateUrl("overview", postId);
  };

  const handleBack = () => {
    setSelectedPostId(null);
    updateUrl(activeTab, null);
  };

  const handleManageComments = (postId: string) => {
    setSelectedPostId(null);
    setActiveTab("comments");
    updateUrl("comments", postId);
  };

  const handleTabChange = (tab: TabId) => {
    if (tab !== "overview") setSelectedPostId(null);
    setActiveTab(tab);
    updateUrl(tab, tab === "comments" ? selectedPostId : null);
  };

  return (
    <section className="space-y-6">
      <div
        role="tablist"
        aria-label="Blog engagement sections"
        className="flex flex-wrap gap-2 border-b border-[#dfe9e4] pb-2"
      >
        {TABS.map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tabItem.id}
            onClick={() => handleTabChange(tabItem.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === tabItem.id
                ? "bg-[#1f6a58] text-white shadow-sm"
                : "text-[#52736a] hover:bg-[#edf3f0] hover:text-[#06201c]"
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" ? (
        selectedPostId ? (
          <PlatformBlogEngagementDetailsScreen
            postId={selectedPostId}
            onBack={handleBack}
            onManageComments={handleManageComments}
          />
        ) : (
          <PlatformBlogEngagementOverviewScreen
            onSelectPost={handleSelectPost}
            onOpenModeration={() => handleTabChange("moderation")}
          />
        )
      ) : activeTab === "comments" ? (
        <PlatformBlogCommentManagementScreen initialBlogId={selectedPostId ?? undefined} />
      ) : activeTab === "moderation" ? (
        <PlatformBlogAiModerationScreen />
      ) : (
        <PlatformBlogModerationHistoryScreen />
      )}
    </section>
  );
}
