import { authenticatedFetch } from "@ihp/auth";

export type EligibleProviderBusinessType = "individual_provider" | "organisation";
export type EligibleProviderEligibility = "individual_provider" | "team_member";
export type EligibleProvidersIneligibleReason =
  | "PROVIDER_SUSPENDED"
  | "PROVIDER_NOT_APPROVED"
  | "ENTERPRISE_INACTIVE"
  | string
  | null;

export interface EligibleProviderItem {
  user_id: string;
  name: string | null;
  eligibility: EligibleProviderEligibility;
}

export interface EligibleProvidersResponse {
  enterprise_id: string;
  tenant_id: string;
  business_type: EligibleProviderBusinessType;
  providers: readonly EligibleProviderItem[];
  ineligible_reason: EligibleProvidersIneligibleReason;
  team_members_checked: boolean;
}

export class EligibleProvidersApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(message: string, status: number, code: string | null = null) {
    super(message);
    this.name = "EligibleProvidersApiError";
    this.status = status;
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Loads and normalizes eligible providers from an application-specific BFF. */
export async function getEligibleProviders(
  enterpriseId: string,
  baseUrl: string,
): Promise<EligibleProvidersResponse> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(enterpriseId)) {
    throw new EligibleProvidersApiError("A valid enterprise ID is required.", 400);
  }
  const response = await authenticatedFetch(
    `${baseUrl.replace(/\/+$/, "")}/${encodeURIComponent(enterpriseId)}/eligible-providers`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    },
  );
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    let code: string | null = null;
    let message = "Eligible providers could not be loaded.";
    if (isRecord(body)) {
      const detail = body.detail;
      if (isRecord(detail)) {
        code = typeof detail.code === "string" ? detail.code : null;
        message = typeof detail.message === "string" ? detail.message : message;
      } else if (typeof detail === "string") {
        message = detail;
      }
    }
    if (response.status === 503 && code === "PROVIDER_CHECK_UNAVAILABLE") {
      throw new EligibleProvidersApiError(message, 503, code);
    }
    throw new EligibleProvidersApiError(message, response.status, code);
  }
  if (!isRecord(body) ||
      typeof body.enterprise_id !== "string" ||
      typeof body.tenant_id !== "string" ||
      (body.business_type !== "individual_provider" && body.business_type !== "organisation") ||
      !Array.isArray(body.providers) ||
      typeof body.team_members_checked !== "boolean") {
    throw new EligibleProvidersApiError("Eligible providers returned an invalid response.", 502);
  }
  const providers = body.providers.flatMap((item): EligibleProviderItem[] => {
    if (!isRecord(item) ||
        typeof item.user_id !== "string" ||
        (item.eligibility !== "individual_provider" && item.eligibility !== "team_member")) {
      return [];
    }
    return [{
      user_id: item.user_id,
      name: typeof item.name === "string" ? item.name : null,
      eligibility: item.eligibility,
    }];
  });
  const ineligibleReason = typeof body.ineligible_reason === "string" ||
    body.ineligible_reason === null
    ? body.ineligible_reason
    : null;
  return {
    enterprise_id: body.enterprise_id,
    tenant_id: body.tenant_id,
    business_type: body.business_type,
    providers,
    ineligible_reason: ineligibleReason,
    team_members_checked: body.team_members_checked,
  };
}
