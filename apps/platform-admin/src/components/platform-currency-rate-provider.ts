import type { CommerceJsonValue, CommerceRecord } from "@ihp/commerce";

/** Rate-provider fields used by the platform settings form. */
export interface RateProviderFormValues {
  provider: string;
  refreshMinutes: string;
}

/** Reads the backend's `refresh_minutes` field without relying on the obsolete UI property. */
export function readRateProviderConfig(value: CommerceJsonValue): RateProviderFormValues {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { provider: "", refreshMinutes: "" };
  const config = value as { readonly [key: string]: CommerceJsonValue };
  const refreshMinutes = config.refresh_minutes;
  return {
    provider: typeof config.provider === "string" ? config.provider : "",
    refreshMinutes: typeof refreshMinutes === "number" && Number.isFinite(refreshMinutes)
      ? String(refreshMinutes)
      : typeof refreshMinutes === "string" ? refreshMinutes : "",
  };
}

/** Builds the validated backend update payload using an integer minute interval. */
export function buildRateProviderPayload(provider: string, refreshMinutes: string): CommerceRecord {
  const parsedMinutes = Number(refreshMinutes);
  if (
    (provider !== "frankfurter" && provider !== "manual")
    || !/^\d+$/.test(refreshMinutes.trim())
    || !Number.isSafeInteger(parsedMinutes)
    || parsedMinutes < 5
    || parsedMinutes > 1440
  ) {
    throw new Error("Choose a supported provider and an interval from 5 to 1440 minutes.");
  }
  return { provider, refresh_minutes: parsedMinutes };
}
