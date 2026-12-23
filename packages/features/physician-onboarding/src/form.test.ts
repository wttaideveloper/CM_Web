import { describe, expect, it } from "vitest";
import {
  createDraftCountryChangePatch,
  createDraftProfessionChangePatch,
  createDraftInputFromApplication,
  getProviderApplicationIssues,
  isValidPersonalIdNumber,
  normalizePersonalIdNumberInput,
  needsGenericIdentityDocument,
  pruneDraftExtraFieldsForCountry,
  validateProviderDocumentFile,
} from "../form";
import type {
  CountryRule,
  PhysicianApplication,
  ProfessionConfig,
} from "../types";

const testCountry: CountryRule = {
  country: "IN",
  country_name: "India",
  authority_label: "Medical Council",
  number_label: "Registration number",
  requires_expiry: true,
  requires_license_document: true,
  requires_identity_document: false,
  extra_fields: [],
  requires_personal_id: false,
  id_types: [],
  active: true,
};
const testLicensedProfession: ProfessionConfig = {
  code: "physician",
  label: "Physician",
  requires_credentials: true,
  active: true,
};

describe("provider document preflight", () => {
  it("accepts PDF, JPEG, and PNG files within the 10 MB limit", () => {
    expect(validateProviderDocumentFile({ name: "license.pdf", type: "application/pdf", size: 1024 })).toBeNull();
    expect(validateProviderDocumentFile({ name: "identity.jpg", type: "image/jpeg", size: 1024 })).toBeNull();
    expect(validateProviderDocumentFile({ name: "certificate.png", type: "image/png", size: 1024 })).toBeNull();
  });

  it("matches the backend date-order rules for registration and certification", () => {
    const registrationContext = {
      profession: testLicensedProfession,
      country: testCountry,
    };
    const equalRegistrationDates = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
        registration_issued_on: "2030-01-01",
        registration_expires_on: "2030-01-01",
      },
      registrationContext,
      new Date("2026-06-07T12:00:00Z"),
    );
    expect(equalRegistrationDates).not.toContainEqual({
      field: "registration_expires_on",
      reason: "dateOrder",
    });

    const reversedRegistrationDates = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
        registration_issued_on: "2030-01-02",
        registration_expires_on: "2030-01-01",
      },
      registrationContext,
      new Date("2026-06-07T12:00:00Z"),
    );
    expect(reversedRegistrationDates).toContainEqual({
      field: "registration_expires_on",
      reason: "dateOrder",
    });

    const reversedCertificationDates = getProviderApplicationIssues(
      {
        profession: "coach",
        country: "IN",
        certification_name: "Coaching",
        issuing_organization: "Board",
        certification_issued_on: "2030-01-02",
        certification_expires_on: "2030-01-01",
        certificate_document_id: "certificate-1",
      },
      {
        profession: { ...testLicensedProfession, requires_credentials: false },
        country: testCountry,
      },
      new Date("2026-06-07T12:00:00Z"),
    );
    expect(reversedCertificationDates).not.toContainEqual({
      field: "certification_expires_on",
      reason: "dateOrder",
    });
  });

  it("rejects unsupported types and files above 10 MB", () => {
    expect(validateProviderDocumentFile({ name: "notes.txt", type: "text/plain", size: 1024 })).toBe("type");
    expect(validateProviderDocumentFile({ name: "large.pdf", type: "application/pdf", size: 10 * 1024 * 1024 + 1 })).toBe("size");
  });
});

it("prunes stale extra values only when matching country metadata is loaded", () => {
  const draft = {
    country: "in",
    extra: {
      state_code: "KA",
      removed_field: "legacy value",
    },
  };
  const selectedCountry: CountryRule = {
    ...testCountry,
    extra_fields: [
      { key: "state_code", label: "State code", required: false },
    ],
  };

  expect(
    pruneDraftExtraFieldsForCountry(draft, selectedCountry).extra,
  ).toEqual({ state_code: "KA" });
  expect(pruneDraftExtraFieldsForCountry(draft).extra).toEqual(draft.extra);
  expect(
    pruneDraftExtraFieldsForCountry(draft, {
      ...selectedCountry,
      country: "AU",
    }).extra,
  ).toEqual(draft.extra);
});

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

describe("createDraftProfessionChangePatch", () => {
  it("clears both credential tracks but preserves identity evidence", () => {
    const patch = createDraftProfessionChangePatch("coach");

    expect(patch).toMatchObject({
      profession: "coach",
      registration_authority: null,
      registration_number: null,
      registration_issued_on: null,
      registration_expires_on: null,
      extra: {},
      license_document_id: null,
      certification_name: null,
      issuing_organization: null,
      certification_issued_on: null,
      certification_expires_on: null,
      certificate_document_id: null,
    });
    expect(patch).not.toHaveProperty("identity_document_id");
    expect(patch).not.toHaveProperty("personal_id_type");
    expect(patch).not.toHaveProperty("personal_id_document_id");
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
  const wellnessProfession: ProfessionConfig = {
    code: "coach",
    label: "Coach",
    requires_credentials: false,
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
        "registration_expires_on",
        "extra.state",
        "license_document_id",
        "personal_id_number",
      ]),
    );
    expect(issues.some(({ field }) => field === "personal_id_document_id")).toBe(true);
  });

  it("validates profile URLs, experience bounds, and bio length", () => {
    const issues = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
        full_name: "Alex Provider",
        email: "not-an-email",
        phone: "123456789",
        specialty: "Wellness",
        qualification: "MBBS",
        years_experience: 81,
        bio: "x".repeat(4001),
        linkedin_url: "https://linkedin.com/company/acme",
      },
      {
        profession: licensedProfession,
        country,
        idTypes: {
          country: "IN",
          required: false,
          id_types: [],
        },
      },
    );

    expect(issues).toContainEqual({ field: "email", reason: "invalid" });
    expect(issues).toContainEqual({ field: "linkedin_url", reason: "invalid" });
    expect(issues).toContainEqual({ field: "years_experience", reason: "invalid" });
    expect(issues).toContainEqual({ field: "bio", reason: "invalid" });
  });

  it("requires wellness credential evidence and rejects expired dates", () => {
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
      reason: "expired",
    });
  });

  it("requires Track B certification issue date and document", () => {
    const issues = getProviderApplicationIssues(
      {
        profession: "coach",
        country: "IN",
        full_name: "Alex Provider",
        email: "alex@example.com",
        phone: "123456789",
        certification_name: "Coaching",
        issuing_organization: "Board",
      },
      {
        profession: wellnessProfession,
        country,
      },
      new Date("2026-06-07T12:00:00"),
    );

    expect(issues).toContainEqual({
      field: "certification_issued_on",
      reason: "required",
    });
    expect(issues).toContainEqual({
      field: "certificate_document_id",
      reason: "required",
    });
  });

  it("treats each expiry date equal to today as expired", () => {
    const now = new Date("2026-06-07T12:00:00Z");
    const idTypes = {
      country: "IN",
      required: true,
      id_types: [
        {
          code: "pan",
          label: "PAN",
          requires_expiry: true,
          document_required: false,
        },
      ],
    };
    const registrationIssues = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
        registration_authority: "Medical Council",
        registration_number: "REG123",
        registration_expires_on: "2026-06-07",
        license_document_id: "license-1",
        personal_id_type: "pan",
        personal_id_number: "ABCDE1234F",
        personal_id_expires_on: "2026-06-07",
      },
      {
        profession: licensedProfession,
        country: { ...country, requires_personal_id: false },
        idTypes,
      },
      now,
    );
    const certificationIssues = getProviderApplicationIssues(
      {
        profession: "coach",
        country: "IN",
        certification_name: "Coaching",
        issuing_organization: "Board",
        certification_issued_on: "2025-01-01",
        certification_expires_on: "2026-06-07",
        certificate_document_id: "certificate-1",
      },
      {
        profession: wellnessProfession,
        country: { ...country, requires_personal_id: false },
      },
      now,
    );

    expect(registrationIssues).toContainEqual({
      field: "registration_expires_on",
      reason: "expired",
    });
    expect(registrationIssues).toContainEqual({
      field: "personal_id_expires_on",
      reason: "expired",
    });
    expect(certificationIssues).toContainEqual({
      field: "certification_expires_on",
      reason: "expired",
    });
  });

  it("uses the backend UTC date when the browser-local calendar is still the prior day", () => {
    const now = new Date("2026-06-08T00:30:00Z");
    Object.defineProperties(now, {
      getFullYear: { value: () => 2026 },
      getMonth: { value: () => 5 },
      getDate: { value: () => 7 },
    });

    const issues = getProviderApplicationIssues(
      {
        profession: "physician",
        country: "IN",
        registration_authority: "Medical Council",
        registration_number: "REG123",
        registration_expires_on: "2026-06-08",
      },
      {
        profession: licensedProfession,
        country: { ...country, requires_personal_id: false },
      },
      now,
    );

    expect(issues).toContainEqual({
      field: "registration_expires_on",
      reason: "expired",
    });
  });

  it("allows an empty registration issue date but still rejects a future one", () => {
    const draft = {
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
      registration_issued_on: null,
    };
    const validationCountry = {
      ...country,
      requires_expiry: false,
      requires_license_document: false,
      requires_personal_id: false,
      extra_fields: [],
    };

    expect(
      getProviderApplicationIssues(
        draft,
        { profession: licensedProfession, country: validationCountry },
        new Date("2026-06-07T12:00:00"),
      ),
    ).toEqual([]);
    expect(
      getProviderApplicationIssues(
        { ...draft, registration_issued_on: "2026-06-08" },
        { profession: licensedProfession, country: validationCountry },
        new Date("2026-06-07T12:00:00"),
      ),
    ).toContainEqual({ field: "registration_issued_on", reason: "invalid" });
  });

  it("rejects future Track A and Track B credential issue dates", () => {
    const trackAIssues = getProviderApplicationIssues(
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
        registration_issued_on: "2027-01-01",
      },
      { profession: licensedProfession, country },
      new Date("2026-06-07T12:00:00"),
    );

    expect(trackAIssues).toContainEqual({
      field: "registration_issued_on",
      reason: "invalid",
    });

    const trackBIssues = getProviderApplicationIssues(
      {
        profession: "coach",
        country: "IN",
        full_name: "Alex Provider",
        email: "alex@example.com",
        phone: "123456789",
        years_experience: 2,
        bio: "Provider bio",
        certification_name: "Coaching",
        issuing_organization: "Board",
        certification_issued_on: "2027-01-01",
        certificate_document_id: "certificate-1",
      },
      { profession: wellnessProfession, country },
      new Date("2026-06-07T12:00:00"),
    );

    expect(trackBIssues).toContainEqual({
      field: "certification_issued_on",
      reason: "invalid",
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

  it("validates and normalizes personal IDs using backend separator rules", () => {
    const panPattern = "^[A-Z]{5}[0-9]{4}[A-Z]$";
    expect(isValidPersonalIdNumber(" abcde1234f ", panPattern)).toBe(true);
    expect(isValidPersonalIdNumber("abcde-1234.f", panPattern)).toBe(true);
    expect(isValidPersonalIdNumber("ABCDE123F", panPattern)).toBe(false);
    expect(isValidPersonalIdNumber("ABCDE1234F", "\\A[A-Z]{5}[0-9]{4}[A-Z]\\Z")).toBe(true);
    expect(isValidPersonalIdNumber("ABCDE1234F", panPattern)).toBe(true);
    expect(isValidPersonalIdNumber("ABCDE1234F", "[")).toBe(false);
    expect(normalizePersonalIdNumberInput(" abcde-1234.f ")).toBe(
      "ABCDE1234F",
    );
    expect(isValidPersonalIdNumber("---", null)).toBe(false);
    expect(isValidPersonalIdNumber("A".repeat(41), null)).toBe(false);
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
      registration_number: null,
      identity_document_id: null,
      personal_id_type: null,
      personal_id_number: undefined,
      personal_id_document_id: null,
      certification_name: null,
      certificate_document_id: null,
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
