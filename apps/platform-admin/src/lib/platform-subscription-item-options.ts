/** Search option for a product or service selectable on a billing plan. */
export interface PlatformSubscriptionItemOption {
  value: string;
  label: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readRecords(response: unknown): readonly unknown[] | null {
  if (Array.isArray(response)) return response;
  if (typeof response === "object" && response !== null && "items" in response && Array.isArray(response.items)) {
    return response.items;
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPlanOptions(response: unknown, tenantId: string, nameField: "product_name" | "service_name"): PlatformSubscriptionItemOption[] | null {
  const records = readRecords(response);
  if (!records) return null;
  return records.flatMap((item) => {
    if (!isRecord(item)) return [];
    const id = item.id;
    const ownerId = item.tenant_id;
    const name = item[nameField];
    if (ownerId !== tenantId || typeof id !== "string" || !UUID_PATTERN.test(id) || typeof name !== "string" || !name.trim()) {
      return [];
    }
    return [{ value: id, label: name.trim() }];
  });
}

/** Maps only the selected enterprise's named products to ID-valued plan options. */
export function getPlatformProductPlanOptions(response: unknown, tenantId: string): PlatformSubscriptionItemOption[] | null {
  return readPlanOptions(response, tenantId, "product_name");
}

/** Maps only the selected enterprise's named services to ID-valued plan options. */
export function getPlatformServicePlanOptions(response: unknown, tenantId: string): PlatformSubscriptionItemOption[] | null {
  return readPlanOptions(response, tenantId, "service_name");
}
