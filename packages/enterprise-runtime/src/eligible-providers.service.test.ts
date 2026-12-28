import { beforeEach, describe, expect, it, vi } from "vitest";

const { authenticatedFetchMock } = vi.hoisted(() => ({
  authenticatedFetchMock: vi.fn(),
}));

vi.mock("@ihp/auth", () => ({
  authenticatedFetch: authenticatedFetchMock,
}));

import {
  EligibleProvidersApiError,
  getEligibleProviders,
} from "./eligible-providers.service";

const enterpriseId = "6f1f7c2e-0d5b-4f5e-9a0d-9b6f0a4b1c11";

describe("eligible providers contract", () => {
  beforeEach(() => {
    authenticatedFetchMock.mockReset();
  });

  it("normalizes organisation and individual-provider responses", async () => {
    authenticatedFetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        enterprise_id: enterpriseId,
        tenant_id: "a3b9d0f4-2a51-4c4b-8a43-52f1f4a7d9e2",
        business_type: "organisation",
        providers: [
          { user_id: "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f", name: "Dr Meera", eligibility: "team_member" },
          { user_id: "8d0f1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b", name: "Provider Two", eligibility: "team_member" },
        ],
        ineligible_reason: null,
        team_members_checked: true,
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        enterprise_id: enterpriseId,
        tenant_id: "a3b9d0f4-2a51-4c4b-8a43-52f1f4a7d9e2",
        business_type: "individual_provider",
        providers: [
          { user_id: "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f", name: "Dr Meera", eligibility: "individual_provider" },
        ],
        ineligible_reason: null,
        team_members_checked: true,
      }), { status: 200 }));

    await expect(getEligibleProviders(enterpriseId, "/api/enterprises")).resolves.toMatchObject({
      business_type: "organisation",
      providers: [{ eligibility: "team_member" }, { eligibility: "team_member" }],
    });
    await expect(getEligibleProviders(enterpriseId, "/api/enterprises")).resolves.toMatchObject({
      business_type: "individual_provider",
      providers: [{ eligibility: "individual_provider" }],
    });
  });

  it("preserves suspended and inactive ineligible reasons", async () => {
    authenticatedFetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        enterprise_id: enterpriseId,
        tenant_id: "tenant",
        business_type: "individual_provider",
        providers: [],
        ineligible_reason: "PROVIDER_SUSPENDED",
        team_members_checked: true,
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        enterprise_id: enterpriseId,
        tenant_id: "tenant",
        business_type: "individual_provider",
        providers: [],
        ineligible_reason: "ENTERPRISE_INACTIVE",
        team_members_checked: true,
      }), { status: 200 }));

    await expect(getEligibleProviders(enterpriseId, "/api/enterprises")).resolves.toMatchObject({
      ineligible_reason: "PROVIDER_SUSPENDED",
    });
    await expect(getEligibleProviders(enterpriseId, "/api/enterprises")).resolves.toMatchObject({
      ineligible_reason: "ENTERPRISE_INACTIVE",
    });
  });

  it("preserves PROVIDER_NOT_APPROVED as a 200 ineligible state", async () => {
    authenticatedFetchMock.mockResolvedValue(
      new Response(JSON.stringify({
        enterprise_id: enterpriseId,
        tenant_id: "tenant",
        business_type: "individual_provider",
        providers: [],
        ineligible_reason: "PROVIDER_NOT_APPROVED",
        team_members_checked: true,
      }), { status: 200 }),
    );

    await expect(getEligibleProviders(enterpriseId, "/api/enterprises")).resolves.toMatchObject({
      ineligible_reason: "PROVIDER_NOT_APPROVED",
      providers: [],
    });
  });

  it("maps 403, 404, and 503 provider-check errors", async () => {
    authenticatedFetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: "Forbidden" }), { status: 403 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: "Not found" }), { status: 404 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: { code: "PROVIDER_CHECK_UNAVAILABLE", message: "Try again" },
      }), { status: 503 }));

    await expect(getEligibleProviders(enterpriseId, "/api/enterprises")).rejects.toMatchObject({ status: 403 });
    await expect(getEligibleProviders(enterpriseId, "/api/enterprises")).rejects.toMatchObject({ status: 404 });
    await expect(getEligibleProviders(enterpriseId, "/api/enterprises")).rejects.toMatchObject({
      status: 503,
      code: "PROVIDER_CHECK_UNAVAILABLE",
    });
  });

  it("rejects invalid enterprise IDs before fetch", async () => {
    await expect(getEligibleProviders("../not-a-uuid", "/api/enterprises")).rejects.toBeInstanceOf(
      EligibleProvidersApiError,
    );
    expect(authenticatedFetchMock).not.toHaveBeenCalled();
  });
});
