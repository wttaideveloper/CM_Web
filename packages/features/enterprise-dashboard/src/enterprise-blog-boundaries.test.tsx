// @vitest-environment jsdom

import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const qc = new QueryClient();

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "post-1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@ihp/enterprise-runtime", () => ({
  useCurrentEnterprise: () => ({ enterpriseId: "ent-1", isLoadingEnterprise: false, enterpriseError: null }),
}));

vi.mock("@ihp/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@ihp/auth")>()),
  useAuth: () => ({ roles: ["enterprise_admin"], isLoading: false }),
}));

vi.mock("./useBlogQueries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./useBlogQueries")>();
  return {
    ...actual,
    useMyBlogPostQuery: vi.fn(),
    useMyBlogFormQuery: vi.fn(() => ({ data: null, isPending: false })),
    useUnpublishBlogPostMutation: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
    useDeleteBlogPostMutation: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
  };
});

import EnterpriseBlogPostDetailsScreen from "./EnterpriseBlogPostDetailsScreen";
import * as blogQueries from "./useBlogQueries";

const basePost = (overrides: any) => ({
  id: "post-1",
  title: "Test Blog",
  slug: "test-blog",
  kind: "blog",
  status: "published",
  is_live: true,
  author_name: "Author",
  published_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  excerpt: "excerpt",
  content: "content",
  custom_fields: {},
  enterprise_id: "ent-1",
  ...overrides,
});

describe("Enterprise blog engagement boundaries", () => {
  it("renders engagement tab for published blog", () => {
    vi.mocked(blogQueries.useMyBlogPostQuery).mockReturnValue({ data: basePost({}), isPending: false, error: null } as any);
    const markup = renderToStaticMarkup(<QueryClientProvider client={qc}><EnterpriseBlogPostDetailsScreen /></QueryClientProvider>);
    expect(markup).toContain("Engagement");
    expect(markup).toContain("Article Content");
  });

  const nonEligible = [
    { kind: "news", status: "published" },
    { kind: "blog", status: "draft" },
    { kind: "blog", status: "pending_approval" },
    { kind: "blog", status: "changes_requested" },
    { kind: "blog", status: "rejected" },
    { kind: "blog", status: "unpublished" },
  ];

  nonEligible.forEach(({ kind, status }) => {
    it(`renders no engagement UI for kind=${kind} status=${status}`, () => {
      vi.mocked(blogQueries.useMyBlogPostQuery).mockReturnValue({
        data: basePost({ kind, status, is_live: status === "published" }),
        isPending: false,
        error: null,
      } as any);
      const markup = renderToStaticMarkup(<QueryClientProvider client={qc}><EnterpriseBlogPostDetailsScreen /></QueryClientProvider>);
      expect(markup).not.toContain(">Engagement<");
      expect(markup).not.toContain("Total Likes");
      expect(markup).not.toContain("Total Comments");
      expect(markup).not.toContain("Request Review");
    });
  });
});
