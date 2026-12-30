import { describe, expect, it } from "vitest";

import {
  checkStatusToPillStatus,
  createPhysicianOnboardingService,
  feeStateToPillStatus,
  getPhysicianQueueStatusLabelKey,
  resolveSignedDocumentUrl,
  sanitizeCountryPayload,
  sanitizeCredentialCheckInput,
  sanitizeDraftPayload,
  sanitizeVerificationFeeSettings,
} from "../service";
import { CONSENT_PURPOSES, ID_TYPE_CODE_REGEX } from "../types";

describe("physician-onboarding contracts", () => {
  it("requests the selected page and source for the application audit trail", async () => {
    let requestUrl = "";
    const fetcher: typeof fetch = async (input) => {
      requestUrl = String(input);
      return Response.json({
        application_id: "application-1",
        items: [],
        total: 0,
        page: 2,
        page_size: 25,
      });
    };
    const service = createPhysicianOnboardingService(
      "/api/platform-super-admin/physicians",
      { fetcher },
    );

    await service.getApplicationAudit(
      "application-1",
      2,
      25,
      "notification",
    );

    const url = new URL(`https://shell.test${requestUrl}`);
    expect(url.pathname).toBe(
      "/api/platform-super-admin/physicians/applications/application-1/audit",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: "2",
      page_size: "25",
      source: "notification",
    });
  });

  it("sends a separate optional notification reason with review decisions", async () => {
    const calls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
    const fetcher: typeof fetch = async (input, init) => {
      calls.push({ input, init });
      return Response.json({ id: "application-1", status: "submitted" });
    };
    const service = createPhysicianOnboardingService(
      "/api/platform-super-admin/physicians",
      { fetcher },
    );

    await service.requestChanges(
      "application-1",
      " Update the credential document ",
      " Please upload a clearer credential document. ",
    );
    await service.rejectApplication("application-1", "Incomplete application", "   ");
    await service.suspendProvider(
      "application-1",
      "Credential review required",
      "Your credential needs to be renewed.",
    );

    expect(calls.map(({ init }) => JSON.parse(String(init?.body)))).toEqual([
      {
        reason: "Update the credential document",
        notification_reason: "Please upload a clearer credential document.",
      },
      { reason: "Incomplete application" },
      {
        reason: "Credential review required",
        notification_reason: "Your credential needs to be renewed.",
      },
    ]);
  });

  it("preserves structured backend field errors", async () => {
    const fetcher: typeof fetch = async () =>
      Response.json(
        {
          detail: {
            code: "APPLICATION_NO_LONGER_VALID",
            message: "The application no longer meets the requirements.",
            errors: [
              {
                field: "registration_expires_on",
                message: "The registration has expired.",
              },
            ],
          },
        },
        { status: 409 },
      );
    const service = createPhysicianOnboardingService(
      "/api/platform-super-admin/physicians",
      { fetcher },
    );

    await expect(
      service.approveApplication("application-1"),
    ).rejects.toMatchObject({
      code: "APPLICATION_NO_LONGER_VALID",
      errors: [
        {
          field: "registration_expires_on",
          message: "The registration has expired.",
        },
      ],
    });
  });

  it("serializes queue filters without an undocumented registration-type field", async () => {
    let requestUrl = "";
    const fetcher: typeof fetch = async (input) => {
      requestUrl = String(input);
      return Response.json({ items: [], total: 0, page: 1, page_size: 20 });
    };
    const service = createPhysicianOnboardingService(
      "/api/platform-super-admin/physicians",
      { fetcher },
    );

    await service.listApplications({
      status: "submitted",
      country: "IN",
      profession: "physician",
      portal_access: "active",
      q: "Meera",
      page: 2,
      page_size: 20,
    });

    const url = new URL(`https://shell.test${requestUrl}`);
    expect(url.pathname).toBe("/api/platform-super-admin/physicians/applications");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      status: "submitted",
      country: "IN",
      profession: "physician",
      portal_access: "active",
      q: "Meera",
      page: "2",
      page_size: "20",
    });
    expect(url.searchParams.has("registration_type")).toBe(false);
  });

  it("forwards AbortSignal to active and historical form fetches", async () => {
    const calls: Array<{ init?: RequestInit }> = [];
    const fetcher: typeof fetch = async (_input, init) => {
      calls.push({ init });
      return Response.json({ version: 1, sections: [] });
    };
    const service = createPhysicianOnboardingService("/api/physicians", {
      fetcher,
    });
    const controller = new AbortController();

    await service.getActiveFormConfiguration(
      { profession: "physician", country: "IN" },
      { signal: controller.signal },
    );
    await service.getApplicationFormConfiguration(
      "01944c5e-7a2b-7c3d-8e4f-123456789abc",
      { signal: controller.signal },
    );

    expect(calls).toHaveLength(2);
    expect(calls[0]?.init?.signal).toBe(controller.signal);
    expect(calls[1]?.init?.signal).toBe(controller.signal);
  });

  it("loads active and locked form configurations and sends custom values", async () => {
    const calls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
    const fetcher: typeof fetch = async (input, init) => {
      calls.push({ input, init });
      return Response.json({
        version_id: "01944c5e-7a2b-7c3d-8e4f-123456789abc",
        version: 3,
        sections: [],
      });
    };
    const service = createPhysicianOnboardingService("/api/physicians", {
      fetcher,
    });

    await service.getActiveFormConfiguration({
      profession: "physician",
      country: "IN",
      specialty: "cardiology",
      domain: "fitness",
      pillar: "wellness",
    });
    await service.getApplicationFormConfiguration(
      "01944c5e-7a2b-7c3d-8e4f-123456789abc",
    );
    await service.saveMyDraft({
      form_configuration_version_id:
        "01944c5e-7a2b-7c3d-8e4f-123456789abc",
      custom_values: [
        {
          field_id: "field-1",
          stable_key: "has_clinic",
          value: "yes",
        },
      ],
    });

    expect(calls[0]?.input).toBe(
      "/api/physicians/form-configuration/active?profession=physician&country=IN&specialty=cardiology&domain=fitness&pillar=wellness",
    );
    expect(calls[1]?.input).toBe(
      "/api/physicians/applications/01944c5e-7a2b-7c3d-8e4f-123456789abc/form-configuration",
    );
    expect(JSON.parse(String(calls[2]?.init?.body))).toMatchObject({
      form_configuration_version_id:
        "01944c5e-7a2b-7c3d-8e4f-123456789abc",
      custom_values: [
        {
          field_id: "field-1",
          stable_key: "has_clinic",
          value: "yes",
        },
      ],
    });
  });

  it("uploads custom fields with version and field ids", async () => {
    let requestBody: BodyInit | null | undefined;
    const fetcher: typeof fetch = async (_input, init) => {
      requestBody = init?.body;
      return Response.json({
        id: "document-1",
        kind: "custom",
        name: "clinic.jpg",
        content_type: "image/jpeg",
        size: 1024,
        uploaded_at: "2026-06-07T12:00:00Z",
      });
    };
    const service = createPhysicianOnboardingService("/api/physicians", {
      fetcher,
    });

    await service.uploadDocument(
      new File(["image"], "clinic.jpg", { type: "image/jpeg" }),
      "custom",
      {
        formConfigurationVersionId:
          "01944c5e-7a2b-7c3d-8e4f-123456789abc",
        fieldId: "field-photos",
      },
    );

    expect(requestBody).toBeInstanceOf(FormData);
    const formData = requestBody as FormData;
    expect(formData.get("kind")).toBe("custom");
    expect(formData.get("form_configuration_version_id")).toBe(
      "01944c5e-7a2b-7c3d-8e4f-123456789abc",
    );
    expect(formData.get("field_id")).toBe("field-photos");
  });

  it("uploads provider documents as multipart file and kind fields", async () => {
    let requestBody: BodyInit | null | undefined;
    let requestUrl = "";
    const fetcher: typeof fetch = async (input, init) => {
      requestUrl = String(input);
      requestBody = init?.body;
      return Response.json({
        id: "document-1",
        kind: "license",
        name: "license.pdf",
        content_type: "application/pdf",
        size: 1024,
        uploaded_at: "2026-06-07T12:00:00Z",
      });
    };
    const service = createPhysicianOnboardingService("/api/v1/physicians", { fetcher });

    await service.uploadDocument(
      new File(["pdf"], "license.pdf", { type: "application/pdf" }),
      "license",
    );

    expect(requestUrl).toBe("/api/v1/physicians/documents");
    expect(requestBody).toBeInstanceOf(FormData);
    const formData = requestBody as FormData;
    expect(formData.get("kind")).toBe("license");
    expect(formData.get("file")).toBeInstanceOf(File);
  });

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

  it("does not send legacy public document URL fields from draft payloads", () => {
    const payload = {
      country: "in",
      license_document_url: "/api/v1/uploads/license.pdf",
      identity_document_url: "https://example.test/identity.pdf",
    } as Parameters<typeof sanitizeDraftPayload>[0];

    expect(sanitizeDraftPayload(payload)).toEqual({ country: "IN" });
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

  it("keeps explicit null date values so saved dates can be cleared", () => {
    expect(
      sanitizeDraftPayload({
        registration_expires_on: null,
        certification_issued_on: null,
        certification_expires_on: null,
        personal_id_expires_on: null,
      }),
    ).toEqual({
      registration_expires_on: null,
      certification_issued_on: null,
      certification_expires_on: null,
      personal_id_expires_on: null,
    });
  });

  it("preserves explicit nulls so profession changes clear saved draft fields", () => {
    expect(
      sanitizeDraftPayload({
        registration_issued_on: null,
        registration_number: null,
        license_document_id: null,
        certification_issued_on: null,
        certificate_document_id: null,
      }),
    ).toEqual({
      registration_issued_on: null,
      registration_number: null,
      license_document_id: null,
      certification_issued_on: null,
      certificate_document_id: null,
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

  it("maps queue machine statuses to applicant-facing waiting and sent-back labels", () => {
    expect(getPhysicianQueueStatusLabelKey("submitted")).toBe("queue.waiting");
    expect(getPhysicianQueueStatusLabelKey("changes_requested")).toBe("queue.sentBack");
    expect(getPhysicianQueueStatusLabelKey("approved")).toBe("status.approved");
    expect(getPhysicianQueueStatusLabelKey("rejected")).toBe("status.rejected");
    expect(getPhysicianQueueStatusLabelKey("suspended")).toBe("status.suspended");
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
