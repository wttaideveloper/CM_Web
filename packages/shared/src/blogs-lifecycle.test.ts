import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  archiveMyBlogPost,
  createMyBlogPost,
  deleteMyBlogPost,
  generateUniqueSlug,
  listAdminBlogCategories,
  listAdminBlogForms,
  listMyBlogPosts,
  normalizeEmbeddedBlogForm,
  unpublishAdminBlogPost,
  BlogsApiError,
  resetStoredBlogs,
} from "./blogs-api";

describe("Blog Lifecycle and Defect Regression Suite", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Network unavailable in mock unit test"));
    resetStoredBlogs();
  });

  describe("DEFECT-MEDIUM-002: Slug Collision Detection & Unique Slug Generation", () => {
    it("generates kebab-case slug for a title", () => {
      const slug = generateUniqueSlug("Healthy Living Guide 2026!", []);
      expect(slug).toBe("healthy-living-guide-2026");
    });

    it("appends incremental suffixes when slug already exists", () => {
      const existing = [
        { id: "1", slug: "cardio-tips" },
        { id: "2", slug: "cardio-tips-1" },
      ];
      const slug = generateUniqueSlug("Cardio Tips", existing);
      expect(slug).toBe("cardio-tips-2");
    });

    it("handles non-Latin, punctuation, and leading/trailing dashes", () => {
      const slug = generateUniqueSlug("---Special Health & Wellness Alert!---", []);
      expect(slug).toBe("special-health-wellness-alert");
    });

    it("falls back to 'post' if title consists entirely of special characters", () => {
      const slug = generateUniqueSlug("??? !!!", []);
      expect(slug).toBe("post");
    });
  });

  describe("Shadow database removal: API failures propagate", () => {
    it("unpublishAdminBlogPost rejects when the API is unavailable", async () => {
      await expect(unpublishAdminBlogPost("post-summit-3", "reason")).rejects.toBeInstanceOf(BlogsApiError);
    });

    it("createMyBlogPost rejects when the API is unavailable", async () => {
      await expect(createMyBlogPost({ kind: "blog", title: "T", content: "c" })).rejects.toBeInstanceOf(BlogsApiError);
    });

    it("deleteMyBlogPost rejects when the API is unavailable", async () => {
      await expect(deleteMyBlogPost("post-summit-3")).rejects.toBeInstanceOf(BlogsApiError);
    });

    it("archiveMyBlogPost rejects when the API is unavailable", async () => {
      await expect(archiveMyBlogPost("post-summit-3", "reason")).rejects.toBeInstanceOf(BlogsApiError);
    });

    it("listMyBlogPosts rejects when the API is unavailable", async () => {
      await expect(listMyBlogPosts({ pageSize: 10 })).rejects.toBeInstanceOf(BlogsApiError);
    });
  });

  describe("DEFECT-MEDIUM-007: Category Post Count Accuracy", () => {
    it("listAdminBlogCategories rejects when the API is unavailable", async () => {
      await expect(listAdminBlogCategories()).rejects.toBeInstanceOf(BlogsApiError);
    });
  });

  describe("Embedded Blog form normalization", () => {
    it("converts the projected form summary into the shared builder schema", () => {
      const formId = "d43f0a3c-8b21-4c7e-9f55-2a6b8e1d4c77";
      const form = normalizeEmbeddedBlogForm({
        form_id: formId,
        version: 4,
        name: "Enterprise Blog",
        mode: "configurable",
        form_type: "blog",
        definition: {
          sections: [{
            id: "section-core",
            title: "Main article details",
            order: 1,
            fields: [{ key: "title", label: "Title", type: "text", required: true }],
          }],
        },
      });

      expect(form?.id).toBe(formId);
      expect(form?.version).toBe(4);
      expect(form?.type).toBe("blog");
      expect(form?.sections[0]?.fields[0]?.key).toBe("title");
    });

    it("keeps the built-in form id empty so revision payloads do not submit a generated id", () => {
      const form = normalizeEmbeddedBlogForm({
        form_id: null,
        version: 0,
        name: "Standard",
        form_type: "both",
        definition: { sections: [] },
      });

      expect(form?.id).toBe("");
      expect(form?.version).toBe(0);
    });

    it("returns null when the detail response has no embedded form", () => {
      expect(normalizeEmbeddedBlogForm(undefined)).toBeNull();
      expect(normalizeEmbeddedBlogForm(null)).toBeNull();
    });
  });

  describe("Single-Active Form Lifecycle Invariant", () => {
    it("guarantees at most one active global form per type in listAdminBlogForms", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          items: [
            { id: "f1", name: "Form 1", type: "blog", status: "active", scope: "global", updated_at: "2026-10-01T00:00:00Z" },
            { id: "f2", name: "Form 2", type: "blog", status: "active", scope: "global", updated_at: "2026-10-02T00:00:00Z" },
            { id: "f3", name: "Form 3", type: "news", status: "active", scope: "global", updated_at: "2026-10-01T00:00:00Z" },
          ],
          pagination: { total: 3, page: 1, page_size: 20, total_pages: 1 },
        }),
      } as Response);

      const forms = await listAdminBlogForms({ status: "active" });
      const blogForms = forms.items.filter((f) => f.type === "blog" && f.scope === "global");
      // Form 2 is newer, so it should be the single active form, and Form 1 should be inactive
      expect(blogForms).toHaveLength(1);
      expect(blogForms[0].id).toBe("f2");
    });
  });
});