import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteMyBlogComment,
  getMyBlogEngagement,
  requestBlogCommentReview,
  listAdminAiModerationQueue,
  restoreAdminBlogComment,
  validateRestoreReason,
  getAdminBlogModerationHistory,
  resetStoredBlogs,
  BlogsApiError,
} from "./blogs-api";

describe("Blog engagement cross-role E2E", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Network unavailable"));
    resetStoredBlogs();
  });

  it("runs EA soft-delete, request review, and SA restore governance", async () => {
    const before = await getMyBlogEngagement("post-habits-1");
    await deleteMyBlogComment("comment-1");
    const after = await getMyBlogEngagement("post-habits-1");
    expect(after.comments_count).toBe(before.comments_count - 1);

    const historyAfterDelete = await getAdminBlogModerationHistory({});
    expect(historyAfterDelete.items.some((l) => l.action === "ea_delete")).toBe(true);

    await requestBlogCommentReview("comment-2", "please review");

    const queue = await listAdminAiModerationQueue({ tab: "ea_requests" });
    const reviewed = queue.items.find((c) => c.id === "comment-2");
    expect(reviewed?.review_requested_by_ea).toBe(true);
    expect(reviewed?.ea_review_reason).toBe("please review");

    await expect(restoreAdminBlogComment("comment-2", "   ", "removed_by_ai")).rejects.toBeInstanceOf(BlogsApiError);

    await restoreAdminBlogComment("comment-2", "valid reason", "removed_by_ai");
    const historyAfterRestore = await getAdminBlogModerationHistory({});
    expect(historyAfterRestore.items.some((l) => l.action === "sa_restore")).toBe(true);

    // comment status published
    const queueAfter = await listAdminAiModerationQueue({ tab: "auto_removed" });
    expect(queueAfter.items.some((c) => c.id === "comment-2")).toBe(false);
  });
});
