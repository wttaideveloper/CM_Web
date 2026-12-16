import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAdminBlogEngagementDetails,
  getAdminBlogEngagementOverview,
  getAdminBlogModerationHistory,
  listAdminAiModerationQueue,
  listAdminBlogComments,
  removeAdminBlogComment,
  restoreAdminBlogComment,
  validateRestoreReason,
  type AdminAiModerationQueueParams,
  type AdminBlogCommentsParams,
  type AdminBlogEngagementOverviewParams,
  type AdminModerationHistoryParams,
} from "@ihp/shared";

export const adminBlogEngagementKeys = {
  all: ["admin-blog-engagement"] as const,
  overview: (params?: AdminBlogEngagementOverviewParams) =>
    [...adminBlogEngagementKeys.all, "overview", params ?? null] as const,
  details: (postId: string) =>
    [...adminBlogEngagementKeys.all, "details", postId] as const,
  commentsAll: () => [...adminBlogEngagementKeys.all, "comments"] as const,
  comments: (params?: AdminBlogCommentsParams) =>
    [...adminBlogEngagementKeys.commentsAll(), params ?? {}] as const,
  moderationHistoryAll: () => [...adminBlogEngagementKeys.all, "moderation-history"] as const,
  moderationHistory: (params?: AdminModerationHistoryParams) =>
    [...adminBlogEngagementKeys.moderationHistoryAll(), params ?? {}] as const,
};

export function useAdminBlogEngagementOverviewQuery(
  params?: AdminBlogEngagementOverviewParams,
) {
  return useQuery({
    queryKey: adminBlogEngagementKeys.overview(params),
    queryFn: () => getAdminBlogEngagementOverview(params),
    staleTime: 30_000,
  });
}

export function useAdminBlogEngagementDetailsQuery(
  postId: string | null | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: adminBlogEngagementKeys.details(postId ?? ""),
    queryFn: () => getAdminBlogEngagementDetails(postId ?? ""),
    enabled: Boolean(postId) && enabled,
    staleTime: 30_000,
  });
}

export function useAdminBlogCommentsQuery(
  params?: AdminBlogCommentsParams,
  enabled = true,
) {
  return useQuery({
    queryKey: adminBlogEngagementKeys.comments(params),
    queryFn: () => listAdminBlogComments(params),
    enabled,
    staleTime: 30_000,
  });
}

export function useAdminBlogAiModerationQueueQuery(
  params?: AdminAiModerationQueueParams,
  enabled = true,
) {
  return useQuery({
    queryKey: [...adminBlogEngagementKeys.all, "ai-moderation", params ?? null] as const,
    queryFn: () => listAdminAiModerationQueue(params),
    enabled,
    staleTime: 30_000,
  });
}

export function useRemoveAdminBlogCommentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, reason }: { commentId: string; reason: string }) =>
      removeAdminBlogComment(commentId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminBlogEngagementKeys.all });
    },
  });
}

export function useRestoreAdminBlogCommentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      commentId,
      reason,
      currentStatus,
    }: {
      commentId: string;
      reason: string;
      currentStatus?: string;
    }) => restoreAdminBlogComment(commentId, reason, currentStatus as any),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminBlogEngagementKeys.all });
    },
  });
}

export function useAdminBlogModerationHistoryQuery(
  params?: AdminModerationHistoryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: adminBlogEngagementKeys.moderationHistory(params),
    queryFn: () => getAdminBlogModerationHistory(params),
    enabled,
    staleTime: 30_000,
  });
}

/** Invalidates all admin blog engagement queries (used by realtime handlers). */
export function invalidateAdminBlogEngagement(queryClient: { invalidateQueries: (opts: any) => void }) {
  queryClient.invalidateQueries({ queryKey: adminBlogEngagementKeys.all });
}

/** Realtime handler for Super Admin blog moderation events. */
export function handlePlatformBlogModerationRealtimeEvent(queryClient: { invalidateQueries: (opts: any) => void }) {
  invalidateAdminBlogEngagement(queryClient);
}

export { validateRestoreReason };