import type { CommerceCountry } from "@ihp/commerce";

/** Loads the public commerce country catalog through the Shell no-store BFF. */
export async function loadShellCommerceCountries(): Promise<readonly CommerceCountry[]> {
  const response = await fetch("/api/commerce/countries", {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Commerce country catalog is temporarily unavailable.");
  const value: unknown = await response.json();
  if (!value || typeof value !== "object" || !("items" in value) || !Array.isArray(value.items)) {
    throw new Error("Commerce country catalog returned an invalid response.");
  }
  return value.items.flatMap((item: unknown) => {
    if (!item || typeof item !== "object") return [];
    const record = item as { code?: unknown; name?: unknown };
    if (typeof record.code !== "string" || !/^[A-Z]{2}$/i.test(record.code) || typeof record.name !== "string") return [];
    return [{ code: record.code.toUpperCase(), name: record.name }];
  });
}
