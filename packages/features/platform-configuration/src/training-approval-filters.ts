/** Shared filter vocabulary for the Super Admin Training approval queue. */

/** UI lifecycle tabs shown in the Training approval queue. */
export const TRAINING_APPROVAL_FILTER_STATUSES = [
  "pending_approval",
  "approved",
  "changes_requested",
  "rejected",
] as const;

/** A lifecycle tab in the Training approval queue. */
export type TrainingApprovalFilterStatus = (typeof TRAINING_APPROVAL_FILTER_STATUSES)[number];

/** Delivery modes declared by the marketplace Training API. */
export const TRAINING_DELIVERY_MODES = [
  { value: "self_paced", label: "Self-paced" },
  { value: "live_online", label: "Live Online" },
  { value: "in_person", label: "In-person" },
  { value: "blended", label: "Blended" },
] as const;

/** Canonical delivery-mode values accepted by the Super Admin BFF. */
export type TrainingDeliveryMode = (typeof TRAINING_DELIVERY_MODES)[number]["value"];

const DELIVERY_MODE_ALIASES: Readonly<Record<string, TrainingDeliveryMode>> = {
  self_paced: "self_paced",
  selfpaced: "self_paced",
  online_self_paced: "self_paced",
  live_online: "live_online",
  liveonline: "live_online",
  online: "live_online",
  virtual: "live_online",
  in_person: "in_person",
  inperson: "in_person",
  inpersontraining: "in_person",
  classroom: "in_person",
  face_to_face: "in_person",
  blended: "blended",
  hybrid: "blended",
};

/**
 * Backend statuses behind each UI tab. Marketplace releases have persisted requested changes as
 * both `changes_requested` and the legacy `needs_revision`, so the queue reads both spellings.
 */
export const TRAINING_APPROVAL_BACKEND_STATUSES: Readonly<Record<TrainingApprovalFilterStatus, readonly string[]>> = {
  pending_approval: ["pending_approval"],
  approved: ["approved"],
  changes_requested: ["changes_requested", "needs_revision"],
  rejected: ["rejected"],
};

/** Normalized parameters used to query one page of the Training approval queue. */
export interface TrainingApprovalListFilters {
  /** Backend lifecycle status to request; use `TRAINING_APPROVAL_BACKEND_STATUSES` for UI tabs. */
  readonly status: string;
  /** One-based page number. */
  readonly page: number;
  /** Debounced free-text search. */
  readonly search: string;
  /** Optional Enterprise identifier supplied by the Super Admin filter. */
  readonly enterpriseId?: string | null;
  /** Optional canonical delivery mode supplied by the Super Admin filter. */
  readonly deliveryMode?: string | null;
}

/** Human-readable label for a Training approval lifecycle tab. */
export function trainingApprovalFilterStatusLabel(status: TrainingApprovalFilterStatus): string {
  if (status === "pending_approval") return "Pending Approval";
  if (status === "changes_requested") return "Changes Requested";
  if (status === "approved") return "Approved";
  return "Rejected";
}

/** Normalizes stored delivery-mode spellings into the filter vocabulary. */
export function normalizeTrainingDeliveryMode(value: string | null | undefined): TrainingDeliveryMode | null {
  const normalized = value?.trim().toLocaleLowerCase().replace(/[\s-]+/g, "_") ?? "";
  return DELIVERY_MODE_ALIASES[normalized] ?? null;
}

/** Builds the allowlisted query string for one Super Admin Training list request. */
export function trainingApprovalListQueryParams(filters: TrainingApprovalListFilters): URLSearchParams {
  const parameters = new URLSearchParams({
    status: filters.status,
    page: String(Math.max(1, Math.floor(filters.page))),
    page_size: "20",
  });
  if (filters.search.trim()) parameters.set("search", filters.search.trim().slice(0, 200));
  if (filters.enterpriseId?.trim()) parameters.set("enterprise_id", filters.enterpriseId.trim());
  const deliveryMode = normalizeTrainingDeliveryMode(filters.deliveryMode);
  if (deliveryMode) parameters.set("delivery_mode", deliveryMode);
  return parameters;
}
