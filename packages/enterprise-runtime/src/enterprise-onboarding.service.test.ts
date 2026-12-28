import { afterEach, describe, expect, it, vi } from "vitest";

import { authenticatedFetch } from "@ihp/auth";

import {
  EnterpriseOnboardingApiError,
  enterpriseOnboardingSetupErrorKey,
  getEnterpriseSetupCurrencies,
  getEnterpriseSetupState,
  normalizeEnterpriseSetupState,
  setupEnterprise,
} from "./enterprise-onboarding.service";

vi.mock("@ihp/auth", () => ({ authenticatedFetch: vi.fn() }));

const enterprise = {
  id: "enterprise-1",
  tenant_id: "tenant-1",
  business_short_name: "Tester Shop",
  business_legal_name: "Tester Shop Private Limited",
  business_email: "owner@example.test",
  status: "active",
  base_currency: null,
};

afterEach(() => vi.mocked(authenticatedFetch).mockReset());

describe("Enterprise onboarding response normalization", () => {
  it("accepts a ready response with nullable tenant and Enterprise fields", () => {
    const state = normalizeEnterpriseSetupState({
      state: "ready",
      setup_allowed: false,
      reason: null,
      tenant: { id: "tenant-1", name: null, status: null },
      enterprise,
      enterprises: [],
      prefill: null,
    });

    expect(state.state).toBe("ready");
    expect(state.enterprise?.base_currency).toBeNull();
    expect(state.tenant?.name).toBeNull();
  });

  it.each(["setup_required", "tenant_not_active", "multiple", "deactivated"] as const)("normalizes the %s state without selecting an Enterprise", (stateName) => {
    const state = normalizeEnterpriseSetupState({ state: stateName, setup_allowed: false, reason: null, tenant: null, enterprise: null, enterprises: [], prefill: null });
    expect(state.state).toBe(stateName);
    expect(state.enterprise).toBeNull();
  });

  it("rejects unknown states and malformed ready responses", () => {
    expect(() => normalizeEnterpriseSetupState({ state: "unexpected" })).toThrow("unsupported");
    expect(() => normalizeEnterpriseSetupState({ state: "ready", setup_allowed: false, enterprise: null })).toThrow("no Enterprise");
  });
});

describe("Enterprise onboarding API", () => {
  it("loads only active supported currencies through the Enterprise Commerce proxy", async () => {
    vi.mocked(authenticatedFetch).mockResolvedValue(new Response(JSON.stringify({
      base_currency: "INR",
      total: 3,
      items: [
        { code: "USD", name: "US Dollar", is_active: true },
        { code: "EUR", name: "Euro", is_active: false },
        { code: "bad", name: "Malformed", is_active: true },
      ],
    }), { status: 200 }));

    await expect(getEnterpriseSetupCurrencies()).resolves.toEqual([{ code: "USD", name: "US Dollar" }]);
    expect(authenticatedFetch).toHaveBeenCalledWith("/api/enterprise-commerce/currencies", expect.objectContaining({
      method: "GET",
      cache: "no-store",
      credentials: "include",
    }));
  });

  it("loads the authenticated onboarding state through the relative API path", async () => {
    vi.mocked(authenticatedFetch).mockResolvedValue(new Response(JSON.stringify({ state: "ready", setup_allowed: false, tenant: { id: "tenant-1", name: null, status: null }, enterprise, enterprises: [], prefill: null }), { status: 200 }));

    await getEnterpriseSetupState();

    expect(authenticatedFetch).toHaveBeenCalledWith("/api/v1/enterprises/me", expect.objectContaining({ method: "GET", credentials: "include" }));
  });

  it.each([201, 200])("accepts HTTP %s setup success without adding tenant_id", async (status) => {
    vi.mocked(authenticatedFetch).mockResolvedValue(new Response(JSON.stringify({ created: status === 201, enterprise }), { status }));

    const result = await setupEnterprise({ business_short_name: "Tester Shop", business_legal_name: "Tester Shop Private Limited", business_email: "owner@example.test" });
    const request = vi.mocked(authenticatedFetch).mock.calls[0]?.[1];

    expect(result.enterprise.id).toBe("enterprise-1");
    expect(JSON.parse(String(request?.body))).toEqual({ business_short_name: "Tester Shop", business_legal_name: "Tester Shop Private Limited", business_email: "owner@example.test" });
  });

  it("supports the optional currency without requiring it", async () => {
    vi.mocked(authenticatedFetch).mockResolvedValue(new Response(JSON.stringify({ created: true, enterprise: { ...enterprise, base_currency: "INR" } }), { status: 201 }));

    await setupEnterprise({ business_short_name: "Tester Shop", business_legal_name: "Tester Shop Private Limited", business_email: "owner@example.test", base_currency: "INR" });

    expect(JSON.parse(String(vi.mocked(authenticatedFetch).mock.calls[0]?.[1]?.body))).toMatchObject({ base_currency: "INR" });
  });

  it.each([403, 409, 422, 503])("normalizes HTTP %s as a typed onboarding error", async (status) => {
    vi.mocked(authenticatedFetch).mockResolvedValue(new Response(JSON.stringify({ detail: "Backend error" }), { status }));

    await expect(setupEnterprise({ business_short_name: "A", business_legal_name: "B", business_email: "owner@example.test" })).rejects.toMatchObject<Partial<EnterpriseOnboardingApiError>>({ status });
  });

  it("preserves structured setup error codes for localized handling", async () => {
    vi.mocked(authenticatedFetch).mockResolvedValue(new Response(JSON.stringify({
      detail: { code: "TENANT_NOT_ACTIVE", message: "Approval is required." },
    }), { status: 403 }));

    await expect(setupEnterprise({
      business_short_name: "A",
      business_legal_name: "B",
      business_email: "owner@example.test",
    })).rejects.toMatchObject<Partial<EnterpriseOnboardingApiError>>({
      code: "TENANT_NOT_ACTIVE",
      message: "Approval is required.",
    });
    expect(enterpriseOnboardingSetupErrorKey(new EnterpriseOnboardingApiError("currency is inactive", 422))).toBe("invalidCurrency");
  });
});
