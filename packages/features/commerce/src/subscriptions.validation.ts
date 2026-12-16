import type { CreateBillingPlanInput } from "./subscriptions.types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AMOUNT_PATTERN = /^\d{1,16}(?:\.\d{1,4})?$/;
const INTERVALS = new Set(["day", "week", "month", "year"]);

/** Validates the shared Commerce plan fields against the backend PlanBody constraints. */
export function validateBillingPlanDraft(
  draft: CreateBillingPlanInput,
  activeCurrencyCodes: readonly string[],
  currencyError: string,
  requireTenant: boolean,
): string | null {
  const tenantId = draft.tenant_id?.trim() ?? "";
  const name = draft.name.trim();
  const itemReference = draft.item_reference.trim();
  const amount = draft.amount.trim();

  if (requireTenant && !UUID_PATTERN.test(tenantId)) return "Select a valid enterprise.";
  if (!name || !itemReference || !amount) return "Name, item reference, and amount are required.";
  if (name.length > 200) return "Plan name must be 200 characters or fewer.";
  if (itemReference.length > 100) return "Item reference must be 100 characters or fewer.";
  if (!AMOUNT_PATTERN.test(amount) || !/[1-9]/.test(amount)) {
    return "Amount must be greater than zero with up to 16 whole-number and 4 decimal places.";
  }
  if (draft.kind !== "product" && draft.kind !== "service") return "Plan kind is invalid.";
  if (draft.kind === "product" && !UUID_PATTERN.test(itemReference)) return "A product plan requires a valid product ID.";
  if (!activeCurrencyCodes.includes(draft.currency)) return currencyError;
  if (!INTERVALS.has(draft.interval)) return "Billing interval is invalid.";
  if (!Number.isInteger(draft.interval_count) || draft.interval_count < 1 || draft.interval_count > 36) {
    return "Interval count must be between 1 and 36.";
  }
  return null;
}
