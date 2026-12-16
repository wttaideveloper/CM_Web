/** Returns the validation message key required before an exemption decision is submitted. */
export function exemptionReviewValidationError(action: "approve" | "reject" | "revoke", note: string, status: string): string | null {
  if (action === "revoke" ? status !== "validated" : status !== "pending") {
    return "actionUnavailable";
  }
  return action !== "approve" && !note.trim() ? "noteRequired" : null;
}
