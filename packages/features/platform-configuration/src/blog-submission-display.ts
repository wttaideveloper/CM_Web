import type {
  BlogCustomFieldValue,
  BlogKind,
  BlogManageDetail,
  BlogManageItem,
  PublicBlogDetail,
} from "@ihp/shared";

/** API post variants accepted by the Super Admin Blog display. */
export type DisplayBlogPost = BlogManageDetail | BlogManageItem | PublicBlogDetail;

/** Values from the current submission, including the form version used to author it. */
export interface BlogSubmissionDisplay {
  title: string;
  kind: BlogKind;
  excerpt: string | null;
  content: string;
  coverImageUrl: string | null;
  category: string | null;
  categoryId: string | null;
  tags: string[];
  customFields?: Record<string, BlogCustomFieldValue>;
  formId?: string | null;
  formVersion?: number | null;
}

/** Resolves the submitted revision when present, preserving its matching fields and form version. */
export function resolveBlogSubmissionDisplay(post: DisplayBlogPost): BlogSubmissionDisplay {
  const revision = "pending_revision" in post ? post.pending_revision : null;
  const detail = "form_id" in post ? post : null;
  return {
    title: revision?.title ?? post.title,
    kind: revision?.kind ?? post.kind,
    excerpt: revision?.excerpt ?? post.excerpt,
    content: revision?.content ?? ("content" in post && typeof post.content === "string" ? post.content : ""),
    coverImageUrl: revision?.cover_image_url ?? post.cover_image_url,
    category: revision?.category ?? post.category,
    categoryId: revision?.category_id ?? post.category_id,
    tags: revision?.tags ?? post.tags,
    customFields: revision?.custom_fields ?? detail?.custom_fields,
    formId: revision?.form_id ?? detail?.form_id,
    formVersion: revision?.form_version ?? detail?.form_version,
  };
}
