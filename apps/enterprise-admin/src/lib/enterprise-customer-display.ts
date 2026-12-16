/** Customer fields available from scoped Enterprise Admin finance records. */
export interface EnterpriseCustomerRecord {
  customer_name?: unknown;
  customer_email?: unknown;
  user_name?: unknown;
  buyer_name?: unknown;
  customer_user_id?: unknown;
  billing?: unknown;
}

/** Display text or a customer ID that can be rendered as a shortened identifier. */
export type EnterpriseCustomerDisplayValue =
  | { kind: "text"; value: string }
  | { kind: "id"; value: string }
  | null;

/** Resolves the best customer label available without making additional API requests. */
export function resolveEnterpriseCustomerDisplay(record: EnterpriseCustomerRecord): EnterpriseCustomerDisplayValue {
  const billing = asRecord(record.billing);
  const displayName = firstNonEmptyString(
    record.customer_name,
    record.user_name,
    record.buyer_name,
    record.customer_email,
    billing?.name,
    billing?.email,
  );
  if (displayName) return { kind: "text", value: displayName };

  const customerId = firstNonEmptyString(record.customer_user_id);
  return customerId ? { kind: "id", value: customerId } : null;
}

function firstNonEmptyString(...values: readonly unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}
