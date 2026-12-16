import type { BlogManageDetail, BlogManageItem, PublicBlogDetail } from "@ihp/shared";

/** Post shapes accepted by the Platform Admin approval queue. */
export type SourceBlogPost = BlogManageItem | BlogManageDetail | PublicBlogDetail;

/**
 * Resolves the article body shown to a Super Admin reviewer.
 *
 * Enterprise submissions can keep the submitted body in a pending revision or in a
 * configured custom field, so the root `content` field is only one of several sources.
 */
export function resolveReviewContent(post: SourceBlogPost, custom: Record<string, unknown>): string {
  const pendingContent = "pending_revision" in post && post.pending_revision && typeof post.pending_revision.content === "string"
    ? post.pending_revision.content
    : "";
  const rootContent = "content" in post && typeof post.content === "string" ? post.content : "";
  const customContent = ["content", "article_content", "body"]
    .map((key) => custom[key])
    .find((value): value is string => typeof value === "string" && value.trim().length > 0) ?? "";
  return pendingContent || rootContent || customContent;
}
