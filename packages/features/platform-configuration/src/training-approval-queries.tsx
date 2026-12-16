"use client";

import { useQuery } from "@tanstack/react-query";

import { isRecord, type TrainingApprovalReview } from "./training-approval-review.types";
import {
  trainingApprovalListQueryParams,
  type TrainingApprovalFilterStatus,
} from "./training-approval-filters";

/** Backend lifecycle values the approval list knows how to render. */
export type TrainingApprovalStatus =
  | "pending_approval"
  | "needs_revision"
  | "changes_requested"
  | "approved"
  | "rejected";

/** Optional cross-enterprise filters available only to the Super Admin. */
export interface TrainingApprovalListFilterOptions {
  /** Restricts the list to one Enterprise. */
  readonly enterpriseId?: string | null;
  /** Restricts the list to one canonical delivery mode. */
  readonly deliveryMode?: string | null;
}

export type TrainingApprovalListItem = Pick<
  TrainingApprovalReview,
  "id" | "enterprise_id" | "enterprise_name" | "title" | "category" | "delivery_mode" | "price" | "currency" | "status" | "created_at"
> & {
  primary_image?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
};
export type TrainingApprovalList = {
  items: TrainingApprovalListItem[];
  pagination: { total: number; page: number; page_size: number; total_pages: number };
};

/** Stable query key including every filter that changes the Training list result. */
export function trainingApprovalListQueryKey(
  status: TrainingApprovalStatus | TrainingApprovalFilterStatus,
  page: number,
  search: string,
  options: TrainingApprovalListFilterOptions = {},
) {
  return [
    "platform",
    "training-approval-list",
    status,
    page,
    search,
    options.enterpriseId ?? "",
    options.deliveryMode ?? "",
  ] as const;
}

/** Platform approval reads go through the bearer-token BFF (Super Admin session), never the
 * marketplace's public list endpoint directly — that endpoint has no auth dependency (it powers
 * the public course catalog), so calling it straight from the browser leaked every tenant's
 * pending/approved/needs-revision Trainings to anyone who opened it, authenticated or not. */
const trainingApprovalsBffBasePath = "/api/platform-super-admin/training-approvals";

/** Lists Trainings in one backend lifecycle state via the Super Admin BFF. */
export async function getTrainingApprovalList(
  status: TrainingApprovalStatus,
  page: number,
  search: string,
  options: TrainingApprovalListFilterOptions = {},
): Promise<TrainingApprovalList> {
  const parameters = trainingApprovalListQueryParams({ status, page, search, ...options });

  const response = await fetch(`${trainingApprovalsBffBasePath}/list?${parameters.toString()}`, { credentials: "include" });
  if (!response.ok) throw new Error();

  const value = await response.json();
  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.pagination) || typeof value.pagination.total !== "number" || typeof value.pagination.page !== "number" || typeof value.pagination.page_size !== "number" || typeof value.pagination.total_pages !== "number" || !value.items.every(isTrainingApprovalListItem)) {
    throw new Error();
  }

  return value as TrainingApprovalList;
}

/**
 * Merges the backend spellings behind one UI lifecycle tab. Requested changes may be stored as
 * either `changes_requested` or the legacy `needs_revision` depending on the marketplace release.
 */
export async function getTrainingApprovalListForStatuses(
  statuses: readonly string[],
  page: number,
  search: string,
  options: TrainingApprovalListFilterOptions = {},
): Promise<TrainingApprovalList> {
  const results = await Promise.all(statuses.map((status) => getTrainingApprovalList(status as TrainingApprovalStatus, page, search, options)));
  if (results.length <= 1) return results[0] ?? { items: [], pagination: { total: 0, page, page_size: 20, total_pages: 0 } };

  const items = results
    .flatMap((result) => result.items)
    .sort((left, right) => {
      const leftDate = left.created_at ?? "";
      const rightDate = right.created_at ?? "";
      return rightDate.localeCompare(leftDate) || left.id.localeCompare(right.id);
    });
  const total = results.reduce((sum, result) => sum + result.pagination.total, 0);
  const totalPages = Math.max(...results.map((result) => result.pagination.total_pages));

  return {
    items,
    pagination: { total, page, page_size: 20, total_pages: totalPages },
  };
}

function isTrainingApprovalListItem(value: unknown): value is TrainingApprovalListItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (value.enterprise_id === null || typeof value.enterprise_id === "string") &&
    typeof value.title === "string" &&
    typeof value.category === "string" &&
    typeof value.status === "string" &&
    (value.enterprise_name === undefined || value.enterprise_name === null || typeof value.enterprise_name === "string") &&
    (value.created_at === undefined || value.created_at === null || typeof value.created_at === "string") &&
    (value.delivery_mode === undefined || value.delivery_mode === null || typeof value.delivery_mode === "string") &&
    (value.start_date === undefined || value.start_date === null || typeof value.start_date === "string") &&
    (value.end_date === undefined || value.end_date === null || typeof value.end_date === "string") &&
    (value.start_time === undefined || value.start_time === null || typeof value.start_time === "string") &&
    (value.end_time === undefined || value.end_time === null || typeof value.end_time === "string")
  );
}

/** Returns the current aggregate pending Training count; combined with events for the approval badge. */
export function usePendingTrainingApprovalCount() {
  return useQuery({
    queryKey: trainingApprovalListQueryKey("pending_approval", 1, ""),
    queryFn: () => getTrainingApprovalList("pending_approval", 1, ""),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
}
