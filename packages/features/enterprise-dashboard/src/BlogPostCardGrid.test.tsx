/** @vitest-environment jsdom */

import React, { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BlogPostCardGrid, type Post } from "./BlogPostCardGrid";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as Record<string, unknown>).React = React;

const publishedPost = {
  id: "post-1",
  title: "Published article",
  summary: "Summary",
  type: "blog",
  category: "general",
  coverImageUrl: "",
  tags: "",
  status: "published",
  createdAt: "2026-11-30T08:00:00.000Z",
  updatedAt: "2026-11-30T08:00:00.000Z",
  author: "Author",
  enterprise: "Enterprise",
  pinned: false,
  enterpriseId: "enterprise-1",
  tenantId: "tenant-1",
  is_live: true,
} as unknown as Post;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) {
    act(() => root?.unmount());
  }
  container?.remove();
  root = null;
  container = null;
  push.mockReset();
});

async function renderGrid(canManageArticles: boolean, posts: Post[] = [publishedPost]) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root?.render(
      <QueryClientProvider client={queryClient}>
        <BlogPostCardGrid
          posts={posts}
          visiblePosts={posts}
          isLoading={false}
          isLoadingEnterprise={false}
          enterpriseUnavailable={false}
          totalCount={posts.length}
          categories={[]}
          detailsBasePath="/admin/blogs"
          onOpenEdit={vi.fn()}
          onUnpublish={vi.fn()}
          onRemoveDraft={vi.fn()}
          onOpenCreate={vi.fn()}
          canManageArticles={canManageArticles}
        />
      </QueryClientProvider>,
    );
  });
}

describe("BlogPostCardGrid authoring permissions", () => {
  it("keeps Provider/internal-user cards read-only while preserving details", async () => {
    await renderGrid(false);

    const moreActions = container?.querySelector<HTMLButtonElement>("button[aria-haspopup='menu']");
    expect(moreActions).not.toBeNull();

    await act(async () => {
      moreActions?.click();
    });

    const menu = container?.querySelector('[role="menu"]');
    expect(menu?.textContent).toContain("View details");
    expect(menu?.textContent).not.toContain("Edit");
    expect(menu?.textContent).not.toContain("Unpublish");
    expect(menu?.textContent).not.toContain("Delete draft");
  });

  it("keeps create and edit actions available for authorized authors", async () => {
    await renderGrid(true);

    const moreActions = container?.querySelector<HTMLButtonElement>("button[aria-haspopup='menu']");
    await act(async () => {
      moreActions?.click();
    });

    expect(container?.querySelector('[role="menu"]')?.textContent).toContain("Edit & submit changes");
    expect(container?.querySelector('[role="menu"]')?.textContent).toContain("Unpublish");
  });

  it("does not expose create controls to a read-only role on an empty list", async () => {
    await renderGrid(false, []);

    expect(container?.textContent).toContain("No posts yet");
    expect(container?.textContent).not.toContain("Create your first post");
  });
});
