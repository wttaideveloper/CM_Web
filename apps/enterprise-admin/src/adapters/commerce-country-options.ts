import { getCommerceCountries, type CommerceRequestOptions } from "@ihp/commerce";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const satisfies CommerceRequestOptions;

/** Loads the public backend country catalog through the authenticated Enterprise BFF. */
export async function loadEnterpriseCommerceCountries(): Promise<readonly { code: string; name: string }[]> {
  const response = await getCommerceCountries(REQUEST_OPTIONS);
  return response.items
    .filter((country) => /^[A-Z]{2}$/.test(country.code))
    .map((country) => ({ code: country.code.toUpperCase(), name: country.name }));
}
