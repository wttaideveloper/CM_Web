import { describe, expect, it } from "vitest";

import { resolveBlogSubmissionDisplay, type DisplayBlogPost } from "./blog-submission-display";

describe("resolveBlogSubmissionDisplay", () => {
  it("uses the pending revision's form version and values for review", () => {
    const post = {
      id: "post-1",
      title: "Live title",
      kind: "blog",
      excerpt: "Live excerpt",
      cover_image_url: "/api/v1/blogs/media/live.jpg",
      category: "Live category",
      category_id: "live-category",
      tags: ["live"],
      custom_fields: { audience: "general" },
      form_id: "live-form",
      form_version: 2,
      content: "Live body",
      pending_revision: {
        kind: "news",
        title: "Submitted title",
        excerpt: "Submitted excerpt",
        cover_image_url: "/api/v1/blogs/media/submitted.jpg",
        category: "Submitted category",
        category_id: "submitted-category",
        tags: ["submitted"],
        content: "Submitted body",
        custom_fields: { audience: "clinicians" },
        form_id: "submitted-form",
        form_version: 4,
      },
    } as DisplayBlogPost;

    expect(resolveBlogSubmissionDisplay(post)).toEqual({
      title: "Submitted title",
      kind: "news",
      excerpt: "Submitted excerpt",
      content: "Submitted body",
      coverImageUrl: "/api/v1/blogs/media/submitted.jpg",
      category: "Submitted category",
      categoryId: "submitted-category",
      tags: ["submitted"],
      customFields: { audience: "clinicians" },
      formId: "submitted-form",
      formVersion: 4,
    });
  });

  it("uses the post values when no pending revision exists", () => {
    const post = {
      id: "post-2",
      title: "Published title",
      kind: "blog",
      excerpt: "Published excerpt",
      cover_image_url: null,
      category: "Wellness",
      category_id: "wellness",
      tags: [],
      content: "Published body",
      custom_fields: { audience: "readers" },
      form_id: "form-1",
      form_version: 3,
    } as DisplayBlogPost;

    expect(resolveBlogSubmissionDisplay(post)).toMatchObject({
      title: "Published title",
      content: "Published body",
      customFields: { audience: "readers" },
      formId: "form-1",
      formVersion: 3,
    });
  });
});
