import type { PlatformSubscriptionItemOption } from "./platform-subscription-item-options";

type SubscriptionItemKind = "product" | "service";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Loads authenticated Super Admin options for the selected enterprise and item type. */
export async function getPlatformSubscriptionItemOptions(
  enterpriseId: string,
  kind: SubscriptionItemKind,
): Promise<PlatformSubscriptionItemOption[]> {
  const params = new URLSearchParams({ tenant_id: enterpriseId, kind });
  const response = await fetch(`/api/platform-super-admin/plan-items?${params.toString()}`, {
    credentials: "include",
    cache: "no-store",
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = isRecord(body) && typeof body.detail === "string" ? body.detail : "Unable to load this enterprise's items.";
    throw new Error(detail);
  }
  if (!isRecord(body) || !Array.isArray(body.items) || !body.items.every((item) =>
    isRecord(item) && typeof item.value === "string" && typeof item.label === "string",
  )) {
    throw new Error("The enterprise item list returned an unsupported response.");
  }
  return body.items.map((item) => {
    if (!isRecord(item) || typeof item.value !== "string" || typeof item.label !== "string") {
      throw new Error("The enterprise item list returned an unsupported option.");
    }
    return { value: item.value, label: item.label };
  });
}
