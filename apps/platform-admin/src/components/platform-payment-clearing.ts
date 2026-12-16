export type ClearingStatus = "pending" | "cleared" | "reversed";
export type ClearingSource = "bank_statement" | "gateway_report";

const CLEARABLE_PAYMENT_STATUSES = new Set(["succeeded", "partially_refunded", "refunded"]);
const ELIGIBILITY_REASON_LABELS: Readonly<Record<string, string>> = {
  payment_not_verified: "Payment not verified",
  fulfillment_unverified: "Fulfillment not verified",
  holding_period: "Holding period in progress",
  funds_not_cleared: "Funds not cleared",
  disputed: "Payment is disputed",
};

/** Returns whether a payment has completed and can have clearing evidence submitted. */
export function canSubmitClearingEvidence(paymentStatus: string): boolean {
  return CLEARABLE_PAYMENT_STATUSES.has(paymentStatus.trim().toLowerCase());
}

/** Payload for submitting or updating payment clearing evidence. */
export interface ClearingEvidencePayload {
  fulfilled_at?: string | null;
  clearing_status: ClearingStatus;
  cleared_at?: string | null;
  source: ClearingSource;
  reference: string;
  disputed: boolean;
}

/** Draft form state for clearing evidence entry. */
export interface ClearingEvidenceDraft {
  fulfilledAt: string;
  clearingStatus: ClearingStatus;
  clearedAt: string;
  source: ClearingSource;
  reference: string;
  disputed: boolean;
}

/** Returns an empty clearing evidence draft. */
export function emptyClearingEvidenceDraft(): ClearingEvidenceDraft {
  return { fulfilledAt: "", clearingStatus: "pending", clearedAt: "", source: "bank_statement", reference: "", disputed: false };
}

/** Validates and normalizes clearing evidence before submission. */
export function validateClearingEvidenceDraft(draft: ClearingEvidenceDraft): { value: ClearingEvidencePayload } | { error: string } {
  const reference = draft.reference.trim();
  if (!reference) return { error: "Reference is required." };
  const fulfilledAt = draft.fulfilledAt.trim();
  const clearedAt = draft.clearedAt.trim();
  if (draft.clearingStatus === "cleared" && !clearedAt) return { error: "Cleared at is required when status is cleared." };
  const now = Date.now();
  for (const [label, value] of [["Fulfilled at", fulfilledAt], ["Cleared at", clearedAt]] as const) {
    if (!value) continue;
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) return { error: `${label} must be a valid date and time.` };
    if (timestamp > now) return { error: `${label} cannot be in the future.` };
  }
  return {
    value: {
      clearing_status: draft.clearingStatus,
      source: draft.source,
      reference,
      disputed: draft.disputed,
      fulfilled_at: toUtcTimestamp(fulfilledAt),
      cleared_at: toUtcTimestamp(clearedAt),
    },
  };
}

/** Converts the Payments API eligibility response into clear, user-facing status values. */
export function normalizeEligibility(value: {
  eligible: boolean;
  eligible_at: string | null;
  reasons: readonly string[];
}): { status: string; hold: string; reason: string; eligibleAt: string | null } {
  const isOnHold = value.reasons.some((reason) => reason === "holding_period" || reason === "funds_not_cleared" || reason === "disputed");
  const reason = value.reasons.length
    ? value.reasons.map((item) => ELIGIBILITY_REASON_LABELS[item] ?? humanizeEligibilityReason(item)).join(", ")
    : value.eligible ? "No eligibility blockers reported" : "The service did not provide a reason.";
  return {
    status: value.eligible ? "Eligible" : "Not eligible",
    hold: isOnHold ? "Yes" : "No",
    reason,
    eligibleAt: value.eligible_at,
  };
}

function toUtcTimestamp(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

function humanizeEligibilityReason(value: string): string {
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
