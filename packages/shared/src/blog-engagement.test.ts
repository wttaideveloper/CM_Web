import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getMyBlogEngagement,
  getMyBlogComments,
  deleteMyBlogComment,
  requestBlogCommentReview,
  getAdminBlogEngagementOverview,
  getAdminBlogEngagementDetails,
  listAdminBlogComments,
  listAdminAiModerationQueue,
  removeAdminBlogComment,
  restoreAdminBlogComment,
  getAdminBlogModerationHistory,
  validateRestoreReason,
  resetStoredBlogs,
  resetStoredBlogComments,
  BlogsApiError,
} from "./blogs-api";
import {
  validateRestoreReason as validateFromShared,
  getMyBlogEngagement as getEngagementFromShared,
} from "@ihp/shared";

describe("Blog engagement & moderation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetStoredBlogComments();
    resetStoredBlogs();
  });

  describe("validateRestoreReason", () => {
    it("throws on empty reason for removed_by_ai", () => {
      expect(() =>
        validateRestoreReason({ status: "removed_by_ai" }, "   "),
      ).toThrow(BlogsApiError);
    });

    it("allows empty reason for non-AI removals", () => {
      expect(() =>
        validateRestoreReason({ status: "removed_by_super_admin" }, ""),
      ).not.toThrow();
    });
  });

  describe("Query parameter formatting", () => {
    it("formats EA comments params", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          new Response(JSON.stringify({ items: [], pagination: { total: 0, page: 1, page_size: 5, total_pages: 0 } }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );

      await getMyBlogComments("post-1", { filter: "active", page: 2, pageSize: 5 });

      expect(fetchSpy).toHaveBeenCalled();
      const url = String(fetchSpy.mock.calls[0][0]);
      expect(url).toContain("page=2");
      expect(url).toContain("page_size=5");
      expect(url).toContain("status=published%2Cpending_review");
    });

    it("formats SA overview params", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          new Response(JSON.stringify({ totals: {}, top_blogs: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );

      await getAdminBlogEngagementOverview({ enterprise_id: "ent-1", search: "foo", date_from: "2026-01-01", date_to: "2026-02-01", comment_status: "published" });

      const url = String(fetchSpy.mock.calls[0][0]);
      expect(url).toContain("enterprise_id=ent-1");
      expect(url).toContain("search=foo");
      expect(url).toContain("date_from=2026-01-01");
      expect(url).toContain("date_to=2026-02-01");
      expect(url).toContain("comment_status=published");
    });
  });

  describe("In-memory mock fallback operations", () => {
    beforeEach(() => {
      vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Network unavailable"));
    });

    it("delete decrements comment count and soft-deletes", async () => {
      const before = await getMyBlogEngagement("post-habits-1");
      await deleteMyBlogComment("comment-1");
      const after = await getMyBlogEngagement("post-habits-1");
      expect(after.comments_count).toBe(before.comments_count - 1);

      const comments = await getMyBlogComments("post-habits-1", { filter: "all" });
      const deleted = comments.items.find((c) => c.id === "comment-1");
      expect(deleted?.status).toBe("removed_by_enterprise_admin");
    });

    it("request review sets flag", async () => {
      await requestBlogCommentReview("comment-2", "please review");
      const comments = await getMyBlogComments("post-habits-1", { filter: "all" });
      const reviewed = comments.items.find((c) => c.id === "comment-2");
      expect(reviewed?.review_requested_by_ea).toBe(true);
      expect(reviewed?.ea_review_reason).toBe("please review");
    });

    it("remove and restore transitions", async () => {
      await removeAdminBlogComment("comment-2", "spam");
      let queue = await listAdminAiModerationQueue({ tab: "manually_removed" });
      expect(queue.items.some((c) => c.id === "comment-2")).toBe(true);

      await restoreAdminBlogComment("comment-2", "ok", "removed_by_super_admin");
      const comments = await listAdminBlogComments({ blog_id: "post-habits-1" });
      const restored = comments.items.find((c) => c.id === "comment-2");
      expect(restored?.status).toBe("published");
    });

    it("restore removed_by_ai requires reason", async () => {
      await expect(restoreAdminBlogComment("comment-2", "  ", "removed_by_ai")).rejects.toBeInstanceOf(BlogsApiError);
    });

    it("request review enforces non-empty reason", async () => {
      await expect(requestBlogCommentReview("comment-1", "   ")).rejects.toBeInstanceOf(BlogsApiError);
    });
  });

  describe("Re-export sanity", () => {
    it("exports new symbols from @ihp/shared", () => {
      expect(typeof validateFromShared).toBe("function");
      expect(typeof getEngagementFromShared).toBe("function");
    });
  });
});
