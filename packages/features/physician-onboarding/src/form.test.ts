import { describe, expect, it } from "vitest";
import {
  createDraftCountryChangePatch,
  createDraftInputFromApplication,
  getProviderApplicationIssues,
  isValidPersonalIdNumber,
  normalizePersonalIdNumberInput,
  needsGenericIdentityDocument,
} from "../form";
import type {
  CountryRule,
  PhysicianApplication,
  ProfessionConfig,
} from "../types";

describe("createDraftInputFromApplication", () => {
  it("hydrates credential dates and never copies a masked personal ID into the write-only input", () => {
    const application: PhysicianApplication = {
      id: "application-1",
      status: "draft",
      can_edit: true,
      can_submit: false,
      missing: [],
      registration_issued_on: "2025-01-02",
      certification_issued_on: "2024-06-07",
      certification_expires_on: "2026-06-07",
      personal_id_type: "pan",
      personal_id_number_masked: "XXXXX1234X",
      documents: [],
      history: [],
      created_at: "2025-01-02T00:00:00Z",
      updated_at: "2025-01-02T00:00:00Z",
    };

    const draft = createDraftInputFromApplication(application);

    expect(draft.registration_issued_on).toBe("2025-01-02");
    expect(draft.certification_issued_on).toBe("2024-06-07");
    expect(draft.certification_expires_on).toBe("2026-06-07");
    expect(draft.personal_id_type).toBe("pan");
    expect("personal_id_number" in draft).toBe(false);
  });
});

describe("getProviderApplicationIssues", () => {
  const country: CountryRule = {
    country: "IN",
    country_name: "India",
    authority_label: "Medical Council",
    number_label: "Registration number",
    requires_expiry: true,
    requires_license_document: true,
    requires_identity_document: false,
    extra_fields: [{ key: "state", label: "State", required: true }],
    requires_personal_id: true,
    id_types: [],
    active: true,
  };
  const licensedProfession: ProfessionConfig = {
    code: "physician",
    label: "Physician",
    requires_credentials: true,
    active: true,
  };

  it("reports missing profile, credential and configured document fields", () => {
    const issues = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
        personal_id_type: "pan",
      },
      {
        profession: licensedProfession,
        country,
        idTypes: {
          country: "IN",
          required: true,
          id_types: [
            {
              code: "pan",
              label: "PAN",
              requires_expiry: false,
              document_required: true,
            },
          ],
        },
      },
      new Date("2026-06-07T12:00:00"),
    );

    expect(issues.map(({ field }) => field)).toEqual(
      expect.arrayContaining([
        "full_name",
        "email",
        "phone",
        "specialty",
        "qualification",
        "years_experience",
        "bio",
        "registration_authority",
        "registration_number",
        "registration_issued_on",
        "registration_expires_on",
        "extra.state",
        "license_document_id",
        "personal_id_number",
      ]),
    );
    expect(issues.some(({ field }) => field === "personal_id_document_id")).toBe(true);
  });

  it("requires wellness credential evidence and rejects expired or reversed dates", () => {
    const wellnessProfession = {
      ...licensedProfession,
      requires_credentials: false,
    };
    const issues = getProviderApplicationIssues(
      {
        profession: "coach",
        country: "IN",
        full_name: "Alex Provider",
        email: "alex@example.com",
        phone: "123456789",
        specialty: "Wellness",
        qualification: "Coach",
        years_experience: 2,
        bio: "Provider bio",
        certification_name: "Coaching",
        issuing_organization: "Board",
        certification_issued_on: "2025-01-01",
        certification_expires_on: "2025-01-01",
      },
      {
        profession: wellnessProfession,
        country: { ...country, requires_personal_id: false, requires_license_document: false },
      },
      new Date("2026-06-07T12:00:00"),
    );

    expect(issues).toContainEqual({
      field: "certificate_document_id",
      reason: "required",
    });
    expect(issues).toContainEqual({
      field: "certification_expires_on",
      reason: "dateOrder",
    });
    expect(issues).toContainEqual({
      field: "certification_expires_on",
      reason: "expired",
    });
  });

  it("accepts a saved, matching masked ID without hydrating its raw number", () => {
    const issues = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
        full_name: "Alex Provider",
        email: "alex@example.com",
        phone: "123456789",
        specialty: "Cardiology",
        qualification: "MBBS",
        years_experience: 5,
        bio: "Provider bio",
        registration_authority: "Medical Council",
        registration_number: "REG123",
        registration_issued_on: "2025-01-01",
        registration_expires_on: "2027-01-01",
        extra: { state: "Delhi" },
        license_document_id: "license-1",
        personal_id_type: "pan",
        personal_id_document_id: "id-1",
      },
      {
        profession: licensedProfession,
        country,
        idTypes: {
          country: "IN",
          required: true,
          id_types: [
            {
              code: "pan",
              label: "PAN",
              requires_expiry: false,
              document_required: true,
            },
          ],
        },
        savedPersonalId: {
          maskedNumber: "XXXXX1234X",
          type: "pan",
          country: "IN",
        },
      },
      new Date("2026-06-07T12:00:00"),
    );

    expect(issues).toEqual([]);
  });

  it("validates configured ID patterns against trimmed, case-normalized values", () => {
    const panPattern = "^[A-Z]{5}[0-9]{4}[A-Z]$";
    expect(isValidPersonalIdNumber(" abcde1234f ", panPattern)).toBe(true);
    expect(isValidPersonalIdNumber("ABCDE123F", panPattern)).toBe(false);
    expect(isValidPersonalIdNumber("ABCDE1234F", "[")).toBe(false);
    expect(normalizePersonalIdNumberInput("abcde1234f", panPattern)).toBe(
      "ABCDE1234F",
    );
    expect(normalizePersonalIdNumberInput("abc123", "^[a-z0-9]+$")).toBe(
      "abc123",
    );
  });

  it("flags an invalid configured personal ID before submission", () => {
    const issues = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
        personal_id_type: "pan",
        personal_id_number: "ABCDE123F",
      },
      {
        profession: licensedProfession,
        country,
        idTypes: {
          country: "IN",
          required: true,
          id_types: [
            {
              code: "pan",
              label: "PAN",
              pattern: "^[A-Z]{5}[0-9]{4}[A-Z]$",
              example: "ABCDE1234F",
              requires_expiry: false,
              document_required: true,
            },
          ],
        },
      },
    );

    expect(issues).toContainEqual({
      field: "personal_id_number",
      reason: "invalid",
    });
  });

  it("clears country-bound values and the write-only ID when the applicant changes country", () => {
    expect(
      createDraftCountryChangePatch("US"),
    ).toMatchObject({
      country: "US",
      registration_number: "",
      identity_document_id: undefined,
      personal_id_type: "",
      personal_id_number: undefined,
      personal_id_document_id: undefined,
    });
  });

  it("avoids requiring a second generic identity upload when personal ID collects a document", () => {
    const dualRuleCountry: CountryRule = {
      ...country,
      requires_identity_document: true,
      requires_personal_id: true,
    };
    const panTypes = {
      country: "IN",
      required: true,
      id_types: [
        {
          code: "pan",
          label: "PAN",
          requires_expiry: false,
          document_required: true,
        },
      ],
    };

    expect(
      needsGenericIdentityDocument(dualRuleCountry, panTypes, {
        personal_id_type: "pan",
      }),
    ).toBe(false);

    const issues = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
        full_name: "Alex Provider",
        email: "alex@example.com",
        phone: "123456789",
        specialty: "Cardiology",
        qualification: "MBBS",
        years_experience: 5,
        bio: "Provider bio",
        registration_authority: "Medical Council",
        registration_number: "REG123",
        registration_issued_on: "2025-01-01",
        registration_expires_on: "2027-01-01",
        extra: { state: "Delhi" },
        license_document_id: "license-1",
        personal_id_type: "pan",
        personal_id_number: "ABCDE1234F",
        personal_id_document_id: "id-1",
      },
      {
        profession: licensedProfession,
        country: dualRuleCountry,
        idTypes: panTypes,
      },
      new Date("2026-06-07T12:00:00"),
    );

    expect(issues).toEqual([]);
  });

  it("requires generic identity upload when personal ID does not collect a document", () => {
    const identityOnlyCountry: CountryRule = {
      ...country,
      requires_identity_document: true,
      requires_personal_id: false,
    };

    expect(
      needsGenericIdentityDocument(identityOnlyCountry, undefined, {}),
    ).toBe(true);

    const issues = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
      },
      {
        profession: licensedProfession,
        country: identityOnlyCountry,
      },
      new Date("2026-06-07T12:00:00"),
    );

    expect(issues).toContainEqual({
      field: "identity_document_id",
      reason: "required",
    });
  });

  it("requires generic identity upload for Track B when country omits both identity and personal ID documents", () => {
    const wellnessProfession = {
      ...licensedProfession,
      requires_credentials: false,
    };
    const minimalCountry: CountryRule = {
      ...country,
      requires_identity_document: false,
      requires_personal_id: false,
    };

    expect(
      needsGenericIdentityDocument(minimalCountry, undefined, {}, wellnessProfession),
    ).toBe(true);

    const issues = getProviderApplicationIssues(
      {
        profession: "coach",
        country: "IN",
      },
      {
        profession: wellnessProfession,
        country: minimalCountry,
      },
      new Date("2026-06-07T12:00:00"),
    );

    expect(issues).toContainEqual({
      field: "identity_document_id",
      reason: "required",
    });
  });
});
