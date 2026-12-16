import type { CommerceJsonValue } from "@ihp/commerce";

export type SettlementVerificationOutcome = "pass" | "mismatch" | "unknown";

const PASS_STATUSES = new Set(["passed", "verified", "valid", "balanced", "matched", "success"]);
const MISMATCH_STATUSES = new Set(["failed", "mismatch", "unbalanced", "discrepancy", "invalid"]);
const RESULT_KEYS = ["verified", "passed", "valid", "balanced", "is_balanced", "matches", "is_valid"] as const;

/** Reads an explicit pass/fail signal without treating any successful HTTP response as a math pass. */
export function getSettlementVerificationOutcome(result: CommerceJsonValue): SettlementVerificationOutcome {
  if (!result || typeof result !== "object" || Array.isArray(result)) return "unknown";
  const record = result as { readonly [key: string]: CommerceJsonValue };
  for (const key of RESULT_KEYS) {
    const value = record[key];
    if (typeof value === "boolean") return value ? "pass" : "mismatch";
  }
  const status = record.status;
  if (typeof status !== "string") return "unknown";
  const normalized = status.trim().toLowerCase();
  if (PASS_STATUSES.has(normalized)) return "pass";
  return MISMATCH_STATUSES.has(normalized) ? "mismatch" : "unknown";
}
