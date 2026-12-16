import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  getAdminBlogPost,
  listAdminBlogCategories,
  listAdminBlogPosts,
  type BlogManageItem,
} from "@ihp/shared";
import { blogAuthoringModuleFor, isPostLinkedToEntity, type BlogAuthoringModule } from "./blog-authoring-utils";
import { blogKeys, type LinkedEntityBlogPostsResult } from "./useBlogQueries";

function queryErrorMessage(error: unknown): string {
  if (!error) return "";
  return error instanceof Error && error.message.trim() ? error.message : "Unable to load linked articles.";
}

/**
 * Loads linked articles through Super Admin read endpoints for read-only inspection.
 * Platform Admin has no current-enterprise context, so the merchant My Posts endpoint
 * cannot be used on that side.
 */
export function useAdminLinkedEntityBlogPostsQuery(
  module: BlogAuthoringModule,
  entityId: string,
  enabled = true,
): LinkedEntityBlogPostsResult {
  const postsQuery = useQuery({
    queryKey: blogKeys.adminPosts(),
    queryFn: () => listAdminBlogPosts({ page: 1, pageSize: 500 }),
    enabled,
    staleTime: 30_000,
  });
  const categoriesQuery = useQuery({
    queryKey: ["blogs", "admin-categories"],
    queryFn: () => listAdminBlogCategories(),
    enabled,
    staleTime: 5 * 60 * 1000,
  });

  const moduleCandidates = useMemo(
    () => (postsQuery.data?.items ?? []).filter(
      (post) => blogAuthoringModuleFor(post.module) === module || post.module === "general" || post.module == null,
    ),
    [postsQuery.data?.items, module],
  );

  const detailQueries = useQueries({
    queries: moduleCandidates.map((candidate) => ({
      queryKey: blogKeys.adminPost(candidate.id),
      queryFn: () => getAdminBlogPost(candidate.id).catch((): BlogManageItem => candidate),
      enabled,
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
