import type { ServiceProviderOption } from "@ihp/services";
import { EligibleProvidersApiError, getEligibleProviders } from "@ihp/enterprise-runtime";

export async function loadEnterpriseServiceProviderOptions(enterpriseId?: string): Promise<ServiceProviderOption[]> {
  if (!enterpriseId?.trim()) {
    throw new EligibleProvidersApiError("A valid enterprise ID is required.", 400);
  }
  try {
    const response = await getEligibleProviders(
      enterpriseId,
      "/api/enterprise-commerce/enterprises",
    );
    if (response.ineligible_reason) {
      throw new EligibleProvidersApiError(
        response.ineligible_reason,
        422,
        response.ineligible_reason,
      );
    }
    return response.providers.map((provider) => ({
      id: provider.user_id,
      userId: provider.user_id,
      fullName: provider.name?.trim() || provider.user_id,
      businessType: response.business_type,
    }));
  } catch (error) {
    if (error instanceof EligibleProvidersApiError) {
      if (error.status === 503) {
        throw new EligibleProvidersApiError("PROVIDER_CHECK_UNAVAILABLE", 503, "PROVIDER_CHECK_UNAVAILABLE");
      }
      if (error.status === 403) {
        throw new EligibleProvidersApiError("PROVIDER_FORBIDDEN", 403, "PROVIDER_FORBIDDEN");
      }
      if (error.status === 404) {
        throw new EligibleProvidersApiError("ENTERPRISE_NOT_FOUND", 404, "ENTERPRISE_NOT_FOUND");
      }
      throw error;
    }
    throw new EligibleProvidersApiError("Eligible providers could not be loaded.", 503);
  }
}
