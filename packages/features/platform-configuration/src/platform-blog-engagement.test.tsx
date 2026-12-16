// @vitest-environment jsdom

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./usePlatformBlogEngagementQueries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./usePlatformBlogEngagementQueries")>();
  return {
    ...actual,
    useAdminBlogEngagementOverviewQuery: vi.fn(),
    useAdminBlogEngagementDetailsQuery: vi.fn(),
    useAdminBlogCommentsQuery: vi.fn(),
    useRemoveAdminBlogCommentMutation: vi.fn(),
    useRestoreAdminBlogCommentMutation: vi.fn(),
    useAdminBlogModerationHistoryQuery: vi.fn(),
    useAdminBlogAiModerationQueueQuery: vi.fn(),
  };
});

vi.mock("@ihp/platform-enterprises", () => ({
  getPlatformEnterprises: vi.fn().mockResolvedValue([]),
}));

import { adminBlogEngagementKeys } from "./usePlatformBlogEngagementQueries";
import * as engagementQueries from "./usePlatformBlogEngagementQueries";
import PlatformBlogEngagementOverviewScreen from "./PlatformBlogEngagementOverviewScreen";
import PlatformBlogEngagementDetailsScreen from "./PlatformBlogEngagementDetailsScreen";
import PlatformBlogCommentManagementScreen from "./PlatformBlogCommentManagementScreen";
import PlatformBlogAiModerationScreen from "./PlatformBlogAiModerationScreen";
import PlatformBlogModerationHistoryScreen from "./PlatformBlogModerationHistoryScreen";

describe("Platform blog engagement", () => {
  it("generates query keys", () => {
    const overviewKey = adminBlogEngagementKeys.overview({ enterprise_id: "e1" });
    const detailsKey = adminBlogEngagementKeys.details("post-1");
    expect(overviewKey).toEqual(["admin-blog-engagement", "overview", { enterprise_id: "e1" }]);
    expect(detailsKey).toEqual(["admin-blog-engagement", "details", "post-1"]);
  });

  it("renders 5 stat cards with 0 fallbacks", () => {
    vi.mocked(engagementQueries.useAdminBlogEngagementOverviewQuery).mockReturnValue({
      data: { totals: {}, top_blogs: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    const markup = renderToStaticMarkup(<PlatformBlogEngagementOverviewScreen />);
    expect(markup).toContain("Total Published Blogs");
    expect(markup).toContain("Total Likes");
    expect(markup).toContain("Total Comments");
    expect(markup).toContain("Active AI Removals");
    expect(markup).toContain("Pending Reviews");
  });

  it("renders filter controls", () => {
    vi.mocked(engagementQueries.useAdminBlogEngagementOverviewQuery).mockReturnValue({
      data: { totals: {}, top_blogs: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    const markup = renderToStaticMarkup(<PlatformBlogEngagementOverviewScreen />);
    expect(markup).toContain("Enterprise");
    expect(markup).toContain("Blog Title");
    expect(markup).toContain("Date From");
    expect(markup).toContain("Date To");
    expect(markup).toContain("Comment Status");
    expect(markup).toContain("Reset");
  });

  it("renders loading skeleton", () => {
    vi.mocked(engagementQueries.useAdminBlogEngagementOverviewQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    } as any);

    const markup = renderToStaticMarkup(<PlatformBlogEngagementOverviewScreen />);
    expect(markup).toContain("animate-pulse");
  });

  it("renders empty state", () => {
    vi.mocked(engagementQueries.useAdminBlogEngagementOverviewQuery).mockReturnValue({
      data: { totals: {}, top_blogs: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    const markup = renderToStaticMarkup(<PlatformBlogEngagementOverviewScreen />);
    expect(markup).toContain("No published blogs match the current filters.");
  });

  it("renders error alert with retry", () => {
    vi.mocked(engagementQueries.useAdminBlogEngagementOverviewQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    } as any);

    const markup = renderToStaticMarkup(<PlatformBlogEngagementOverviewScreen />);
    expect(markup).toContain("Unable to load engagement overview.");
    expect(markup).toContain("Retry");
  });

  it("displays aggregate details without profile links", () => {
    vi.mocked(engagementQueries.useAdminBlogEngagementDetailsQuery).mockReturnValue({
      data: {
        post: { title: "Test Blog", enterprise_name: "Ent", published_at: "2026-01-01T00:00:00Z" },
        engagement: { likes_count: 5, comments_count: 3, wishlist_count: 2 },
        recent_comments: [{ id: "c1", user_display_name: "Alice", content: "Hi" }],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    const markup = renderToStaticMarkup(
      <PlatformBlogEngagementDetailsScreen postId="post-1" />,
    );
    expect(markup).toContain("Total Likes");
    expect(markup).toContain("Total Comments");
    expect(markup).toContain("Total Wishlist Saves");
    expect(markup).not.toContain("<a ");
    expect(markup).not.toContain("href=");
  });
});

describe("Platform blog comment management", () => {
  const mockComments = [
    {
      id: "c1",
      post_id: "blog-1",
      post_title: "Blog One",
      enterprise_id: "ent-1",
      enterprise_name: "Ent One",
      user_id: "u1",
      user_display_name: "Alice",
      content: "Hello world",
      status: "published",
      ai_status: "safe",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "c2",
      post_id: "blog-1",
      post_title: "Blog One",
      enterprise_id: "ent-1",
      enterprise_name: "Ent One",
      user_id: "u2",
      user_display_name: "Bob",
      content: "Removed",
      status: "removed_by_ai",
      ai_status: "removed",
      ai_reason: "toxic",
      review_requested_by_ea: false,
      created_at: "2026-01-02T00:00:00Z",
      updated_at: "2026-01-02T00:00:00Z",
    },
  ];

  const setup = () => {
    vi.mocked(engagementQueries.useAdminBlogCommentsQuery).mockReturnValue({
      data: { items: mockComments, pagination: { total: 2, page: 1, page_size: 20, total_pages: 1 } },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.mocked(engagementQueries.useRemoveAdminBlogCommentMutation).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({ success: true }),
      isPending: false,
    } as any);
    vi.mocked(engagementQueries.useRestoreAdminBlogCommentMutation).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({ success: true }),
      isPending: false,
    } as any);
  };

  it("renders cross-enterprise comments with non-clickable names and badges", () => {
    setup();
    const markup = renderToStaticMarkup(<PlatformBlogCommentManagementScreen />);
    expect(markup).toContain("Alice");
    expect(markup).toContain("Hello world");
    expect(markup).toContain("published");
    expect(markup).not.toContain("<a ");
  });

  it("pre-filters via initialBlogId", () => {
    setup();
    renderToStaticMarkup(<PlatformBlogCommentManagementScreen initialBlogId="blog-9" />);
    // blog_id passed through; query called with blog_id
    const lastCall = vi.mocked(engagementQueries.useAdminBlogCommentsQuery).mock.calls.at(-1);
    expect(lastCall?.[0]?.blog_id).toBe("blog-9");
  });

  it("renders loading, empty, error states", () => {
    vi.mocked(engagementQueries.useAdminBlogCommentsQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.mocked(engagementQueries.useRemoveAdminBlogCommentMutation).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    vi.mocked(engagementQueries.useRestoreAdminBlogCommentMutation).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    let markup = renderToStaticMarkup(<PlatformBlogCommentManagementScreen />);
    expect(markup).toContain("animate-pulse");

    vi.mocked(engagementQueries.useAdminBlogCommentsQuery).mockReturnValue({
      data: { items: [], pagination: { total: 0, page: 1, page_size: 20, total_pages: 0 } },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    markup = renderToStaticMarkup(<PlatformBlogCommentManagementScreen />);
    expect(markup).toContain("No comments match the current filters.");

    vi.mocked(engagementQueries.useAdminBlogCommentsQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    } as any);
    markup = renderToStaticMarkup(<PlatformBlogCommentManagementScreen />);
    expect(markup).toContain("Unable to load comments.");
    expect(markup).toContain("Retry");
  });
});

describe("Platform blog moderation history", () => {
  const logs = [
    {
      id: "log-1",
      comment_id: "c1",
      post_id: "blog-1",
      action: "sa_remove",
      actor_id: "sa-1",
      actor_name: "Super Admin",
      actor_role: "super_admin",
      reason: "spam",
      created_at: "2026-01-01T00:00:00Z",
    },
  ];

  it("renders immutable entries with no edit/delete buttons", () => {
    vi.mocked(engagementQueries.useAdminBlogModerationHistoryQuery).mockReturnValue({
      data: { items: logs, pagination: { total: 1, page: 1, page_size: 20, total_pages: 1 } },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    const markup = renderToStaticMarkup(<PlatformBlogModerationHistoryScreen />);
    expect(markup).toContain("sa_remove");
    expect(markup).toContain("Super Admin");
    expect(markup).toContain("spam");
    expect(markup).not.toContain("Edit");
    expect(markup).not.toContain("Delete");
  });

  it("renders loading, empty, error states", () => {
    vi.mocked(engagementQueries.useAdminBlogModerationHistoryQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    } as any);
    let markup = renderToStaticMarkup(<PlatformBlogModerationHistoryScreen />);
    expect(markup).toContain("animate-pulse");

    vi.mocked(engagementQueries.useAdminBlogModerationHistoryQuery).mockReturnValue({
      data: { items: [], pagination: { total: 0, page: 1, page_size: 20, total_pages: 0 } },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    markup = renderToStaticMarkup(<PlatformBlogModerationHistoryScreen />);
    expect(markup).toContain("No moderation history entries match the current filters.");

    vi.mocked(engagementQueries.useAdminBlogModerationHistoryQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    } as any);
    markup = renderToStaticMarkup(<PlatformBlogModerationHistoryScreen />);
    expect(markup).toContain("Unable to load moderation history.");
    expect(markup).toContain("Retry");
  });
});

describe("Realtime invalidation handlers", () => {
  it("invalidates admin engagement keys", () => {
    const qc = { invalidateQueries: vi.fn() };
    const { handlePlatformBlogModerationRealtimeEvent } = engagementQueries as any;
    // fallback: call invalidateAdminBlogEngagement if exported
    if (typeof engagementQueries.invalidateAdminBlogEngagement === "function") {
      engagementQueries.invalidateAdminBlogEngagement(qc);
    } else if (typeof handlePlatformBlogModerationRealtimeEvent === "function") {
      handlePlatformBlogModerationRealtimeEvent(qc);
    }
    expect(qc.invalidateQueries).toHaveBeenCalled();
  });
});

describe("Platform blog AI moderation queue", () => {
  it("renders queue tabs, AI/report signals, and Inspect/Restore actions", () => {
    vi.mocked(engagementQueries.useAdminBlogAiModerationQueueQuery).mockReturnValue({
      data: {
        items: [
          {
            id: "c-ai-1",
            post_id: "blog-1",
            post_title: "NAD+ Longevity",
            enterprise_id: "ent-1",
            enterprise_name: "GreenLife",
            user_id: "u1",
            user_display_name: "Bob",
            content: "Flagged comment text",
            status: "removed_by_ai",
            ai_status: "removed",
            ai_reason: "Unsafe medical claim",
            ai_category: "unsafe_medical",
            ai_confidence_score: 0.92,
            reports_count: 2,
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          },
        ],
        pagination: { total: 1, page: 1, page_size: 20, total_pages: 1 },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.mocked(engagementQueries.useRemoveAdminBlogCommentMutation).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    vi.mocked(engagementQueries.useRestoreAdminBlogCommentMutation).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);

    const markup = renderToStaticMarkup(<PlatformBlogAiModerationScreen />);
    expect(markup).toContain("AI Moderation &amp; Triage Inbox");
    expect(markup).toContain("Auto-Removed");
    expect(markup).toContain("Awaiting Review");
    expect(markup).toContain("EA Requests");
    expect(markup).toContain("Flagged comment text");
    expect(markup).toContain("Unsafe medical claim");
    expect(markup).toContain("92%");
    expect(markup).toContain("2 report(s)");
    expect(markup).toContain("Comment Inspector");
    expect(markup).toContain("Approve / Restore");
  });
});
