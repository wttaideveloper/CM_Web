// @vitest-environment jsdom

import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const qc = new QueryClient();

vi.mock("./usePlatformBlogEngagementQueries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./usePlatformBlogEngagementQueries")>();
  return {
    ...actual,
    useAdminBlogCommentsQuery: vi.fn(),
    useAdminBlogEngagementDetailsQuery: vi.fn(),
  };
});

import * as engagementQueries from "./usePlatformBlogEngagementQueries";
import PlatformBlogCommentManagementScreen from "./PlatformBlogCommentManagementScreen";
import PlatformBlogEngagementDetailsScreen from "./PlatformBlogEngagementDetailsScreen";

describe("Platform blog privacy", () => {
  it("renders non-clickable commenter names and no liker/wishlister lists", () => {
    vi.mocked(engagementQueries.useAdminBlogCommentsQuery).mockReturnValue({
      data: {
        items: [
          {
            id: "c1",
            post_id: "blog-1",
            post_title: "Blog",
            enterprise_id: "ent-1",
            enterprise_name: "Ent",
            user_id: "u1",
            user_display_name: "Alice",
            content: "Hi",
            status: "published",
            ai_status: "safe",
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

    const markup = renderToStaticMarkup(<QueryClientProvider client={qc}><PlatformBlogCommentManagementScreen /></QueryClientProvider>);
    expect(markup).toContain("Alice");
    expect(markup).not.toContain("<a ");
    expect(markup).not.toContain("href=");
    expect(markup).not.toContain("role=\"link\"");
    expect(markup.toLowerCase()).not.toContain("liker");
    expect(markup.toLowerCase()).not.toContain("wishlister");
  });

  it("details screen has no profile links", () => {
    vi.mocked(engagementQueries.useAdminBlogEngagementDetailsQuery).mockReturnValue({
      data: {
        post: { title: "Blog", enterprise_name: "Ent", published_at: "2026-01-01T00:00:00Z" },
        engagement: { likes_count: 1, comments_count: 1, wishlist_count: 1 },
        recent_comments: [{ id: "c1", user_display_name: "Alice", content: "Hi" }],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    const markup = renderToStaticMarkup(<QueryClientProvider client={qc}><PlatformBlogEngagementDetailsScreen postId="post-1" /></QueryClientProvider>);
    expect(markup).not.toContain("<a ");
    expect(markup).not.toContain("href=");
  });
});
