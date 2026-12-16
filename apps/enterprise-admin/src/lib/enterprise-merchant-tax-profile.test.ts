import { expect, it } from "vitest";
import { CommerceApiError } from "@ihp/commerce";

import { MERCHANT_TAX_PROFILE_MISSING_DETAIL, enterpriseMerchantTaxProfileQueryKey, formatMerchantTaxProfileDate, getEnterpriseMerchantTaxProfileState, hasEnterpriseMerchantTaxProfileScope, isMissingEnterpriseMerchantTaxProfile, merchantTaxProfileDisplayFields, merchantTaxProfileSaveErrorKey, parseEnterpriseMerchantTaxProfile } from "./enterprise-merchant-tax-profile.ts";

const TENANT_ID = "2122fbf0-64cd-4e3b-8ccb-22913912f1ea";

class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

const validProfile = {
  country: "IN", state: "Karnataka", tax_id: "29ABCDE1234F1Z5", tax_id_type: "GSTIN",
  legal_name: "Example Business", address: "Bengaluru", postal_code: "560001", is_tax_registered: true,
  tenant_id: TENANT_ID, updated_at: "2026-10-31T10:30:00Z",
};

it("validates and maps the confirmed profile response without altering values", () => {
  const profile = parseEnterpriseMerchantTaxProfile(validProfile, TENANT_ID);
  expect(profile).toEqual(validProfile);
  expect(merchantTaxProfileDisplayFields(profile)).toEqual([
    { key: "merchantCountry", value: "IN" }, { key: "merchantState", value: "Karnataka" },
    { key: "merchantPostalCode", value: "560001" }, { key: "merchantTaxId", value: "29ABCDE1234F1Z5" }, { key: "merchantTaxIdType", value: "GSTIN" },
    { key: "merchantLegalName", value: "Example Business" }, { key: "merchantAddress", value: "Bengaluru" },
    { key: "merchantTaxRegistrationStatus", value: "registered" }, { key: "merchantTaxProfileUpdatedAt", value: "2026-10-31T10:30:00Z" },
  ]);
});

it("preserves nullable fields and a false registration status", () => {
  const profile = parseEnterpriseMerchantTaxProfile({ ...validProfile, state: null, tax_id: null, tax_id_type: null, legal_name: null, address: null, postal_code: null, is_tax_registered: false, updated_at: null }, TENANT_ID);
  expect(profile.state).toBeNull();
  expect(profile.tax_id).toBeNull();
  expect(profile.postal_code).toBeNull();
  expect(merchantTaxProfileDisplayFields(profile)[7]?.value).toBe("notRegistered");
  expect(formatMerchantTaxProfileDate(profile.updated_at)).toBe("");
});

it("rejects mismatched tenant identity and invalid required/nullable fields", () => {
  expect(() => parseEnterpriseMerchantTaxProfile({ ...validProfile, tenant_id: "6cc5b54e-9ed1-471e-ae23-f3d0ca13e662" }, TENANT_ID)).toThrow(/authenticated tenant/);
  expect(() => parseEnterpriseMerchantTaxProfile({ ...validProfile, tenant_id: "not-a-uuid" }, TENANT_ID)).toThrow(/invalid shape/);
  expect(() => parseEnterpriseMerchantTaxProfile({ ...validProfile, country: null }, TENANT_ID)).toThrow(/invalid shape/);
  expect(() => parseEnterpriseMerchantTaxProfile({ ...validProfile, is_tax_registered: "true" }, TENANT_ID)).toThrow(/invalid shape/);
  expect(() => parseEnterpriseMerchantTaxProfile({ ...validProfile, address: 3 }, TENANT_ID)).toThrow(/invalid shape/);
  expect(() => parseEnterpriseMerchantTaxProfile({ ...validProfile, postal_code: "123456789012345678901" }, TENANT_ID)).toThrow(/invalid shape/);
});

it("rejects non-object responses instead of presenting an invented empty profile", () => {
  expect(() => parseEnterpriseMerchantTaxProfile(null, TENANT_ID)).toThrow(/invalid shape/);
  expect(() => parseEnterpriseMerchantTaxProfile([], TENANT_ID)).toThrow(/invalid shape/);
});

it("query keys isolate account, tenant and current enterprise", () => {
  expect(enterpriseMerchantTaxProfileQueryKey("account-a", TENANT_ID, "enterprise-a")).not.toEqual(enterpriseMerchantTaxProfileQueryKey("account-b", TENANT_ID, "enterprise-a"));
  expect(enterpriseMerchantTaxProfileQueryKey("account-a", TENANT_ID, "enterprise-a")).not.toEqual(enterpriseMerchantTaxProfileQueryKey("account-a", "other-tenant", "enterprise-a"));
  expect(enterpriseMerchantTaxProfileQueryKey("account-a", TENANT_ID, "enterprise-a")).not.toEqual(enterpriseMerchantTaxProfileQueryKey("account-a", TENANT_ID, "enterprise-b"));
});

it("only the exact confirmed 404 detail becomes the missing-profile state", () => {
  const confirmed = new ApiError(404, MERCHANT_TAX_PROFILE_MISSING_DETAIL);
  const otherNotFound = new ApiError(404, "Invoice not found");
  expect(isMissingEnterpriseMerchantTaxProfile(confirmed)).toBe(true);
  expect(isMissingEnterpriseMerchantTaxProfile(otherNotFound)).toBe(false);
  expect(getEnterpriseMerchantTaxProfileState({ isLoading: false, isError: true, error: confirmed, profile: undefined })).toBe("missing-profile");
  for (const error of [otherNotFound, new ApiError(401, "Not authenticated"), new ApiError(403, "Forbidden"), new Error("Network error")]) {
    expect(getEnterpriseMerchantTaxProfileState({ isLoading: false, isError: true, error, profile: undefined })).toBe("error");
  }
});

it("maps profile validation errors to friendly copy without exposing API details", () => {
  expect(merchantTaxProfileSaveErrorKey(new ApiError(422, "raw validation detail"))).toBe("merchantTaxProfileInvalidDetails");
  expect(merchantTaxProfileSaveErrorKey(new CommerceApiError(422, "invalid state", { code: "invalid_state" }))).toBe("merchantTaxProfileInvalidState");
  expect(merchantTaxProfileSaveErrorKey(new ApiError(500, "raw server detail"))).toBe("merchantTaxProfileSaveFailed");
  expect(merchantTaxProfileSaveErrorKey(new Error("network failure"))).toBe("merchantTaxProfileSaveFailed");
});

it("requires complete authenticated cache scope and distinguishes loading from success", () => {
  expect(hasEnterpriseMerchantTaxProfileScope("account", TENANT_ID, "enterprise")).toBe(true);
  expect(hasEnterpriseMerchantTaxProfileScope(null, TENANT_ID, "enterprise")).toBe(false);
  expect(hasEnterpriseMerchantTaxProfileScope("account", null, "enterprise")).toBe(false);
  expect(hasEnterpriseMerchantTaxProfileScope("account", TENANT_ID, null)).toBe(false);
  expect(getEnterpriseMerchantTaxProfileState({ isLoading: true, isError: false, error: null, profile: undefined })).toBe("loading");
  expect(getEnterpriseMerchantTaxProfileState({ isLoading: false, isError: false, error: null, profile: parseEnterpriseMerchantTaxProfile(validProfile, TENANT_ID) })).toBe("loaded");
});
