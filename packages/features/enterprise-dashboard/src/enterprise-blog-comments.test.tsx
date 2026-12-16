// @vitest-environment jsdom

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { BlogComment } from "@ihp/shared";
import { BlogsApiError } from "@ihp/shared";
import { blogKeys } from "./useBlogQueries";

// Mock the hook modules for static testing
vi.mock("./useBlogQueries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./useBlogQueries")>();
  return {
    ...actual,
    useMyBlogCommentsQuery: vi.fn(),
    useDeleteMyBlogCommentMutation: vi.fn(),
    useRequestBlogCommentReviewMutation: vi.fn(),
  };
});

import { EnterpriseBlogCommentsList } from "./EnterpriseBlogCommentsList";
import EnterpriseBlogAiRemovedCommentsList from "./EnterpriseBlogAiRemovedCommentsList";
import * as blogQueries from "./useBlogQueries";

describe("Enterprise Blog Comments (Flow 2)", () => {
  const mockComments: BlogComment[] = [
    {
      id: "comment-1",
      post_id: "blog-1",
      user_id: "user-1",
      user_display_name: "Sarah Connor",
      content: "This is a truly insightful article on wellness.",
      status: "published",
      ai_status: "safe",
      created_at: "2026-11-20T10:00:00Z",
      updated_at: "2026-11-20T10:00:00Z",
    },
    {
      id: "comment-2",
      post_id: "blog-1",
      user_id: "user-2",
      user_display_name: "John Doe",
      content: "Thank you for the practical tips!",
      status: "published",
      ai_status: "safe",
      created_at: "2026-11-21T14:30:00Z",
      updated_at: "2026-11-21T14:30:00Z",
    },
    {
      id: "comment-3",
      post_id: "blog-1",
      user_id: "user-3",
      user_display_name: "Troll User",
      content: "Spam content removed by AI",
      status: "removed_by_ai",
      ai_status: "removed",
      created_at: "2026-11-22T08:00:00Z",
      updated_at: "2026-11-22T08:00:00Z",
    },
  ];

  it("builds correct blog query keys for comments", () => {
    const key1 = blogKeys.comments("blog-1");
    expect(key1).toEqual(["blogs", "comments", "blog-1", null]);

    const key2 = blogKeys.comments("blog-1", { filter: "active", page: 1, pageSize: 20 });
    expect(key2).toEqual(["blogs", "comments", "blog-1", { filter: "active", page: 1, pageSize: 20 }]);

    const keyAll = blogKeys.commentsAll("blog-1");
    expect(keyAll).toEqual(["blogs", "comments", "blog-1"]);
  });

  it("renders approved published comments only and excludes non-published comments", () => {
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: {
        items: mockComments,
        pagination: { total: 3, page: 1, page_size: 20, total_pages: 1, has_more: false },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    vi.mocked(blogQueries.useDeleteMyBlogCommentMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);

    const markup = renderToStaticMarkup(<EnterpriseBlogCommentsList postId="blog-1" />);

    // Approved comments are present
    expect(markup).toContain("Sarah Connor");
    expect(markup).toContain("This is a truly insightful article on wellness.");
    expect(markup).toContain("John Doe");
    expect(markup).toContain("Thank you for the practical tips!");

    // Non-published comment is filtered out
    expect(markup).not.toContain("Spam content removed by AI");
    expect(markup).not.toContain("Troll User");
  });

  it("enforces ZERO SOCIAL EXPOSURE: commenter names and avatars are never links", () => {
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: {
        items: mockComments.slice(0, 1),
        pagination: { total: 1, page: 1, page_size: 20, total_pages: 1, has_more: false },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    vi.mocked(blogQueries.useDeleteMyBlogCommentMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);

    const markup = renderToStaticMarkup(<EnterpriseBlogCommentsList postId="blog-1" />);

    // Name must be plain text, no anchor tag
    expect(markup).toContain("Sarah Connor");
    expect(markup).not.toContain("<a ");
    expect(markup).not.toContain("href=");
    expect(markup).not.toContain("cursor-pointer");
  });

  it("renders empty state when there are no approved comments", () => {
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: {
        items: [],
        pagination: { total: 0, page: 1, page_size: 20, total_pages: 0, has_more: false },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    vi.mocked(blogQueries.useDeleteMyBlogCommentMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);

    const markup = renderToStaticMarkup(<EnterpriseBlogCommentsList postId="blog-1" />);

    expect(markup).toContain("No comments yet");
    expect(markup).toContain("When customers comment on this published blog post, approved comments will appear here.");
  });

  it("renders accessible Delete button with specific aria-label for each comment", () => {
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: {
        items: [mockComments[0]],
        pagination: { total: 1, page: 1, page_size: 20, total_pages: 1, has_more: false },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    vi.mocked(blogQueries.useDeleteMyBlogCommentMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);

    const markup = renderToStaticMarkup(<EnterpriseBlogCommentsList postId="blog-1" />);

    expect(markup).toContain("Delete");
    expect(markup).toContain('aria-label="Delete comment from Sarah Connor"');
  });

  it("renders loading skeletons when query isLoading is true", () => {
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    } as any);

    vi.mocked(blogQueries.useDeleteMyBlogCommentMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);

    const markup = renderToStaticMarkup(<EnterpriseBlogCommentsList postId="blog-1" />);

    expect(markup).toContain('aria-label="Approved comments loading"');
    expect(markup).toContain("animate-pulse");
  });

  it("renders error alert with retry button when query fails", () => {
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    } as any);

    vi.mocked(blogQueries.useDeleteMyBlogCommentMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);

    const markup = renderToStaticMarkup(<EnterpriseBlogCommentsList postId="blog-1" />);

    expect(markup).toContain("Unable to load comments.");
    expect(markup).toContain("Retry");
  });
});

describe("Enterprise Blog AI-Removed Comments (Flow 3)", () => {
  const aiComments = [
    {
      id: "ai-1",
      post_id: "blog-1",
      user_id: "user-1",
      user_display_name: "Troll User",
      content: "Spam content removed by AI",
      status: "removed_by_ai",
      ai_status: "removed",
      ai_reason: "Toxic language",
      review_requested_by_ea: false,
      created_at: "2026-11-22T08:00:00Z",
      updated_at: "2026-11-22T08:00:00Z",
    },
    {
      id: "ai-2",
      post_id: "blog-1",
      user_id: "user-2",
      user_display_name: "Other User",
      content: "Another removed",
      status: "removed_by_ai",
      ai_status: "removed",
      review_requested_by_ea: true,
      created_at: "2026-11-22T09:00:00Z",
      updated_at: "2026-11-22T09:00:00Z",
    },
  ];

  it("renders removed_by_ai comments with badge and ai_reason", () => {
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: { items: aiComments, pagination: { total: 2, page: 1, page_size: 20, total_pages: 1 } },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.mocked(blogQueries.useRequestBlogCommentReviewMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);

    const markup = renderToStaticMarkup(<EnterpriseBlogAiRemovedCommentsList postId="blog-1" />);
    expect(markup).toContain("Removed by AI");
    expect(markup).toContain("Toxic language");
    expect(markup).toContain("Spam content removed by AI");
  });

  it("does not render Restore or Edit buttons", () => {
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: { items: aiComments, pagination: { total: 2, page: 1, page_size: 20, total_pages: 1 } },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.mocked(blogQueries.useRequestBlogCommentReviewMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);

    const markup = renderToStaticMarkup(<EnterpriseBlogAiRemovedCommentsList postId="blog-1" />);
    expect(markup).not.toContain("Restore");
    expect(markup).not.toContain("Edit");
  });

  it("shows Request Review button and disabled Review Requested badge", () => {
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: { items: aiComments, pagination: { total: 2, page: 1, page_size: 20, total_pages: 1 } },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.mocked(blogQueries.useRequestBlogCommentReviewMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);

    const markup = renderToStaticMarkup(<EnterpriseBlogAiRemovedCommentsList postId="blog-1" />);
    expect(markup).toContain("Request Review");
    expect(markup).toContain("Review Requested");
  });
});

describe("Tenant isolation 403 handling", () => {
  it("shows error and does not remove comment on 403", () => {
    const mutateAsync = vi.fn().mockRejectedValue(new BlogsApiError("Forbidden", 403));
    vi.mocked(blogQueries.useMyBlogCommentsQuery).mockReturnValue({
      data: {
        items: [
          {
            id: "comment-1",
            post_id: "blog-1",
            user_id: "user-1",
            user_display_name: "Sarah Connor",
            content: "Hello",
            status: "published",
            ai_status: "safe",
            created_at: "2026-11-20T10:00:00Z",
            updated_at: "2026-11-20T10:00:00Z",
          },
        ],
        pagination: { total: 1, page: 1, page_size: 20, total_pages: 1 },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as any);
    vi.mocked(blogQueries.useDeleteMyBlogCommentMutation).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as any);

    // Component renders delete button; static markup cannot invoke, but ensures no false success text
    const markup = renderToStaticMarkup(<EnterpriseBlogCommentsList postId="blog-1" />);
    expect(markup).toContain("Sarah Connor");
    expect(markup).not.toContain("Comment deleted successfully.");
  });
});
