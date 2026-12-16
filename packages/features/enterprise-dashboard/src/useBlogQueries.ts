import { useMemo } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createMyBlogPost,
  deleteMyBlogComment,
  deleteMyBlogPost,
  getBlogUploadSignedUrl,
  getMyBlogComments,
  getMyBlogEngagement,
  getMyBlogForm,
  getMyBlogPost,
  listBlogCategories,
  listMyBlogPosts,
  requestBlogCommentReview,
  submitMyBlogPost,
  unpublishMyBlogPost,
  updateMyBlogPost,
  type BlogCategory,
  type BlogComment,
  type BlogKind,
  type BlogEngagementSummary,
  type BlogManageDetail,
  type BlogManageItem,
  type BlogPostPayload,
  type BlogStatus,
  type MyBlogCommentsParams,
} from "@ihp/shared";
import { blogAuthoringModuleFor, isPostLinkedToEntity, type BlogAuthoringModule } from "./blog-authoring-utils";

/** Central query keys for Blog data, including short-lived signed asset URLs. */
export const blogKeys = {
  all: ["blogs"] as const,
  signedUrl: (fileId: string) => [...blogKeys.all, "signed-url", fileId] as const,
  post: (postId: string, enterpriseId?: string | null) => [...blogKeys.all, "post", postId, enterpriseId ?? null] as const,
  postAll: () => [...blogKeys.all, "post"] as const,
  adminPost: (postId: string) => [...blogKeys.all, "admin-post", postId] as const,
  adminPosts: () => [...blogKeys.all, "admin-posts"] as const,
  form: (kind: BlogKind, enterpriseId?: string | null) => [...blogKeys.all, "form", kind, enterpriseId ?? null] as const,
  engagement: (postId: string) => [...blogKeys.all, "engagement", postId] as const,
  comments: (postId: string, params?: MyBlogCommentsParams) => [...blogKeys.all, "comments", postId, params ?? null] as const,
  commentsAll: (postId: string) => [...blogKeys.all, "comments", postId] as const,
};

/**
 * Fetches a signed URL for a protected Blog asset. Stays cached for 10 minutes so the
 * 15-minute backend token is refreshed before it expires.
 */
export function useBlogSignedUrlQuery(fileId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: blogKeys.signedUrl(fileId ?? ""),
    queryFn: () => getBlogUploadSignedUrl(fileId ?? ""),
    enabled: Boolean(fileId) && enabled,
    staleTime: 10 * 60 * 1000,
  });
}

/** Loads one tenant-scoped post through the authenticated My Posts endpoint. */
export function useMyBlogPostQuery(postId: string | null | undefined, enterpriseId?: string | null, enabled = true) {
  return useQuery({
    queryKey: blogKeys.post(postId ?? "", enterpriseId),
    queryFn: () => getMyBlogPost(postId ?? "", enterpriseId ?? undefined),
    enabled: Boolean(postId && enterpriseId) && enabled,
    staleTime: 30_000,
  });
}

export function useMyBlogEngagementQuery(postId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: blogKeys.engagement(postId ?? ""),
    queryFn: () => getMyBlogEngagement(postId ?? ""),
    enabled: Boolean(postId) && enabled,
    staleTime: 30_000,
  });
}

export function useMyBlogCommentsQuery(
  postId: string | null | undefined,
  params?: MyBlogCommentsParams,
  enabled = true,
) {
  return useQuery({
    queryKey: blogKeys.comments(postId ?? "", params),
    queryFn: () => getMyBlogComments(postId ?? "", params),
    enabled: Boolean(postId) && enabled,
    staleTime: 30_000,
  });
}

/** Loads the active Enterprise form for a post kind; never calls Super Admin builder endpoints. */
export function useMyBlogFormQuery(kind: BlogKind, enterpriseId?: string | null, enabled = true) {
  return useQuery({
    queryKey: blogKeys.form(kind, enterpriseId),
    queryFn: () => getMyBlogForm(kind, enterpriseId ?? undefined),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useMyBlogPostsQuery(
  filters: {
    page?: number;
    pageSize?: number;
    status?: BlogStatus;
    kind?: BlogKind;
    search?: string;
  } = {},
  enterpriseId?: string,
  enabled = true,
) {
  return useQuery({
    queryKey: ["blogs", "my-posts", enterpriseId ?? null, filters],
    queryFn: () => listMyBlogPosts({ ...filters, enterpriseId }),
    enabled: enabled && Boolean(enterpriseId),
    staleTime: 30_000,
  });
}

export function useBlogCategoriesQuery(enabled = true) {
  return useQuery({
    queryKey: ["blogs", "categories"],
    queryFn: () => listBlogCategories(),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

/** Result of loading articles linked to one Enterprise listing. */
export interface LinkedEntityBlogPostsResult {
  /** Posts whose hydrated metadata links them to the requested entity. */
  readonly posts: BlogManageItem[];
  /** Categories used to render each post's category label. */
  readonly categories: BlogCategory[];
  /** True until the list, categories, and candidate details have resolved. */
  readonly loading: boolean;
  /** Friendly reason the linked articles could not be loaded. */
  readonly error: string;
}

function queryErrorMessage(error: unknown): string {
  if (!error) return "";
  return error instanceof Error && error.message.trim() ? error.message : "Unable to load linked articles.";
}

/**
 * Loads articles linked to a contextual entity through React Query.
 * The list endpoint omits custom metadata, so module and `general` candidates are hydrated
 * through the My Posts detail endpoint before the authoritative entity UUID is checked.
 */
export function useLinkedEntityBlogPostsQuery(
  module: BlogAuthoringModule,
  entityId: string,
  enterpriseId: string | null | undefined,
  enabled = true,
): LinkedEntityBlogPostsResult {
  const postsQuery = useMyBlogPostsQuery({ page: 1, pageSize: 100 }, enterpriseId ?? undefined, enabled);
  const categoriesQuery = useBlogCategoriesQuery(enabled);

  const moduleCandidates = useMemo(
    () => (postsQuery.data?.items ?? []).filter(
      (post) => blogAuthoringModuleFor(post.module) === module || post.module === "general" || post.module == null,
    ),
    [postsQuery.data?.items, module],
  );

  const detailQueries = useQueries({
    queries: moduleCandidates.map((candidate) => ({
      queryKey: blogKeys.post(candidate.id, enterpriseId),
      queryFn: () => getMyBlogPost(candidate.id, enterpriseId ?? undefined).catch((): BlogManageItem => candidate),
      enabled: enabled && Boolean(enterpriseId),
      staleTime: 30_000,
    })),
  });

  const matchingPosts = useMemo(
    () => detailQueries
      .map((query, index) => query.data ?? moduleCandidates[index])
      .filter((post): post is BlogManageItem => Boolean(post) && isPostLinkedToEntity(post, module, entityId)),
    [detailQueries, moduleCandidates, module, entityId],
  );

  return {
    posts: matchingPosts,
    categories: categoriesQuery.data ?? [],
    loading: !enabled || postsQuery.isPending || categoriesQuery.isPending || detailQueries.some((query) => query.isPending),
    error: queryErrorMessage(postsQuery.error ?? categoriesQuery.error),
  };
}

export function useCreateBlogPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BlogPostPayload) => createMyBlogPost(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["blogs", "my-posts"] });
    },
  });
}

export function useUpdateBlogPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<BlogPostPayload> }) =>
      updateMyBlogPost(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["blogs", "my-posts"] });
      void queryClient.invalidateQueries({ queryKey: blogKeys.postAll() });
    },
  });
}

/** Submits a staged Enterprise revision for Super Admin review. */
export function useSubmitBlogPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changeNotes }: { id: string; changeNotes?: string }) =>
      submitMyBlogPost(id, changeNotes),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["blogs", "my-posts"] });
      void queryClient.invalidateQueries({ queryKey: blogKeys.postAll() });
    },
  });
}

export function useDeleteBlogPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteMyBlogPost(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["blogs", "my-posts"] });
      void queryClient.invalidateQueries({ queryKey: blogKeys.postAll() });
    },
  });
}

export function useUnpublishBlogPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => unpublishMyBlogPost(id, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["blogs", "my-posts"] });
      void queryClient.invalidateQueries({ queryKey: blogKeys.postAll() });
    },
  });
}

export function useDeleteMyBlogCommentMutation(postId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => deleteMyBlogComment(commentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: blogKeys.commentsAll(postId) });
      void queryClient.invalidateQueries({ queryKey: blogKeys.engagement(postId) });
    },
  });
}

export function useRequestBlogCommentReviewMutation(postId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, reason }: { commentId: string; reason: string }) =>
      requestBlogCommentReview(commentId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: blogKeys.commentsAll(postId) });
    },
  });
}

export function invalidateEnterpriseBlogEngagement(
  queryClient: { invalidateQueries: (opts: any) => void },
  postId: string,
) {
  queryClient.invalidateQueries({ queryKey: blogKeys.engagement(postId) });
  queryClient.invalidateQueries({ queryKey: blogKeys.commentsAll(postId) });
}

export type { BlogManageDetail };