import { describe, expect, it } from "vitest";

import {
  checkStatusToPillStatus,
  createPhysicianOnboardingService,
  feeStateToPillStatus,
  resolveSignedDocumentUrl,
  sanitizeCountryPayload,
  sanitizeCredentialCheckInput,
  sanitizeDraftPayload,
  sanitizeVerificationFeeSettings,
} from "../service";
import { CONSENT_PURPOSES, ID_TYPE_CODE_REGEX } from "../types";

describe("physician-onboarding contracts", () => {
  it("uses the provider portal-access retry and identity-link endpoints", async () => {
    const calls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
    const fetcher: typeof fetch = async (input, init) => {
      calls.push({ input, init });
      return Response.json({ id: "application-1", status: "approved" });
    };
    const service = createPhysicianOnboardingService(
      "/api/platform-super-admin/physicians",
      { fetcher },
    );

    await service.retryPortalAccess("application-1");
    await service.linkPortalAccess(
      "application-1",
      "785d6550-0be8-4470-add7-449098ec4b35",
    );

    expect(calls.map(({ input }) => input)).toEqual([
      "/api/platform-super-admin/physicians/applications/application-1/portal-access",
      "/api/platform-super-admin/physicians/applications/application-1/portal-access/link",
    ]);
    expect(calls[0]?.init?.method).toBe("POST");
    expect(calls[1]?.init).toMatchObject({
      method: "POST",
      body: JSON.stringify({
          identity_tenant_id: "785d6550-0be8-4470-add7-449098ec4b35",
      }),
    });
  });

  it("enforces lowercase Personal ID codes", () => {
    expect(ID_TYPE_CODE_REGEX.test("pan")).toBe(true);
    expect(ID_TYPE_CODE_REGEX.test("state_id")).toBe(true);
    expect(ID_TYPE_CODE_REGEX.test("PAN")).toBe(false);
    expect(ID_TYPE_CODE_REGEX.test("1pan")).toBe(false);
  });

  it("strips unknown extra keys and normalizes country payloads", () => {
    const cleaned = sanitizeCountryPayload({
      country_name: "India",
      authority_label: "State Medical Council",
      number_label: "Registration Number",
      requires_expiry: false,
      requires_license_document: true,
      requires_identity_document: true,
      extra_fields: [
        { key: " state ", label: " State ", required: true } as never,
      ],
      requires_personal_id: true,
      id_types: [
        {
          code: "PAN",
          label: " PAN Card ",
          requires_expiry: false,
          document_required: true,
        },
      ],
      active: true,
    });

    expect(cleaned.extra_fields).toEqual([
      { key: "state", label: "State", required: true },
    ]);
    expect(cleaned.id_types[0].code).toBe("pan");
  });

  it("omits empty write-only Personal ID numbers and uppercases ISO2", () => {
    expect(
      sanitizeDraftPayload({ country: "in", personal_id_number: "   " }),
    ).toEqual({ country: "IN" });
    expect(
      sanitizeDraftPayload({
        country: "in",
        personal_id_number: " ABCDE1234F ",
      }),
    ).toEqual({ country: "IN", personal_id_number: "ABCDE1234F" });
  });

  it("omits blank optional date fields from draft payloads", () => {
    expect(
      sanitizeDraftPayload({
        registration_issued_on: "",
        registration_expires_on: "   ",
        certification_issued_on: "",
        certification_expires_on: " ",
        personal_id_expires_on: "",
      }),
    ).toEqual({});

    expect(
      sanitizeDraftPayload({
        registration_issued_on: "2025-01-02",
        registration_expires_on: "",
        certification_issued_on: "2024-06-07",
        certification_expires_on: "2026-06-07",
        personal_id_expires_on: " ",
      }),
    ).toEqual({
      registration_issued_on: "2025-01-02",
      certification_issued_on: "2024-06-07",
      certification_expires_on: "2026-06-07",
    });
  });

  it("resolves signed document URLs", () => {
    const relativeUrl = "/api/v1/physicians/documents/doc1/content?sig=abc";
    expect(
      resolveSignedDocumentUrl(
        relativeUrl,
        "/api/platform-super-admin/physicians",
        "https://api.example.com",
      ),
    ).toBe(
      "https://api.example.com/api/v1/physicians/documents/doc1/content?sig=abc",
    );
  });

  it("matches the backend consent purpose values", () => {
    expect(CONSENT_PURPOSES).toEqual([
      "ai_document_review",
      "credential_verification",
      "online_verification",
    ]);
  });

  it("normalizes verification fee settings", () => {
    const cleaned = sanitizeVerificationFeeSettings({
      enabled: true,
      amount: 499,
      currency: "   ",
      prices_include_tax: true,
      collect_before: "submit",
      waived_countries: [" in ", "IN", ""],
      waived_professions: [" Physician ", "physician"],
      description: "  One-time verification fee  ",
    });

    expect(cleaned).toEqual({
      enabled: true,
      amount: 499,
      currency: null,
      prices_include_tax: true,
      collect_before: "submit",
      waived_countries: ["IN"],
      waived_professions: ["physician"],
      description: "One-time verification fee",
    });
  });

  it("omits blank optional fields from credential-check payloads", () => {
    expect(
      sanitizeCredentialCheckInput({
        status: "verified",
        reference_id: "  WES-123  ",
        source: "   ",
        note: " Confirmed ",
      }),
    ).toEqual({
      status: "verified",
      reference_id: "WES-123",
      note: "Confirmed",
    });
  });

  it("maps fee and check states to supported StatusPill statuses", () => {
    expect(feeStateToPillStatus("paid")).toBe("paid");
    expect(feeStateToPillStatus("refunded")).toBe("refunded");
    expect(feeStateToPillStatus("unpaid")).toBe("pending");
    expect(feeStateToPillStatus("waived")).toBe("completed");
    expect(feeStateToPillStatus("not_required")).toBe("inactive");

    expect(checkStatusToPillStatus("verified")).toBe("completed");
    expect(checkStatusToPillStatus("not_verified")).toBe("failed");
    expect(checkStatusToPillStatus("inconclusive")).toBe("pending");
    expect(checkStatusToPillStatus("unavailable")).toBe("pending");
  });
});
