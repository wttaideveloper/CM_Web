/** Source governance for Super Admin Blog & News management. */
export type BlogPostSourceFilter = "all" | "platform" | "enterprise";

/** Minimal post shape needed to decide whether Super Admin may mutate a row. */
export interface GovernedBlogPost {
  readonly authorType?: string | null;
  readonly enterprise?: string | null;
  readonly enterpriseId?: string | null;
}

/**
 * Classifies a post as platform-authored or Enterprise-authored.
 * `author_type` is authoritative; legacy rows fall back to their Enterprise identity.
 */
export function blogPostSource(post: GovernedBlogPost): "platform" | "enterprise" {
  const authorType = post.authorType?.trim().toLocaleLowerCase();
  if (authorType === "platform" || authorType === "super_admin" || authorType === "superadmin") return "platform";
  if (authorType === "merchant" || authorType === "enterprise") return "enterprise";
  if (post.enterpriseId) return "enterprise";
  if (post.enterprise && post.enterprise.trim() && post.enterprise.trim() !== "Platform Super Admin") return "enterprise";
  return "platform";
}

/** Returns true only for platform-authored posts that Super Admin may edit or publish. */
export function isPlatformPost(post: GovernedBlogPost): boolean {
  return blogPostSource(post) === "platform";
}

/** Single mutation gate used by row actions, detail actions, and confirmation handlers. */
export function canSuperAdminMutatePost(post: GovernedBlogPost): boolean {
  return isPlatformPost(post);
}

/** Client-side Source filter used by the All Posts table. */
export function matchesBlogPostSourceFilter(post: GovernedBlogPost, filter: BlogPostSourceFilter): boolean {
  if (filter === "all") return true;
  return blogPostSource(post) === filter;
}
