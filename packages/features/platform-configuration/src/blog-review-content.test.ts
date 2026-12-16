import { describe, expect, it } from "vitest";

import { resolveReviewContent, type SourceBlogPost } from "./blog-review-content.ts";

const asPost = (value: Record<string, unknown>): SourceBlogPost => value as unknown as SourceBlogPost;

describe("resolveReviewContent", () => {
  it("prefers the submitted pending revision over the live root body", () => {
    const post = asPost({
      content: "Published body",
      pending_revision: { content: "Submitted revision body" },
    });
    expect(resolveReviewContent(post, { article_content: "Custom body" })).toBe("Submitted revision body");
  });

  it("uses the root body when no pending revision is present", () => {
    const post = asPost({ content: "Root body" });
    expect(resolveReviewContent(post, { body: "Custom body" })).toBe("Root body");
  });

  it("falls back to configured article body fields in priority order", () => {
    const post = asPost({});
    expect(resolveReviewContent(post, { body: "From body" })).toBe("From body");
    expect(resolveReviewContent(post, { article_content: "From article", body: "From body" })).toBe("From article");
    expect(resolveReviewContent(post, { content: "From content", article_content: "From article" })).toBe("From content");
  });

  it("ignores blank custom values and returns an empty string when no body exists", () => {
    const post = asPost({ content: "" });
    expect(resolveReviewContent(post, { article_content: "   ", body: "From body" })).toBe("From body");
    expect(resolveReviewContent(post, { article_content: "   ", body: null })).toBe("");
  });
});
