/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IndividualProviderFields } from "./IndividualProviderFields";
import type { IndividualProviderFieldsProps } from "./IndividualProviderFields";
import { normalizeServerIssueField } from "./IndividualProviderIssueList";
import type {
  CountryIdTypesResponse,
  CountryRule,
  PhysicianApplicationDraftInput,
  ProfessionConfig,
} from "@ihp/physician-onboarding/types";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) =>
      key === "applicant.personalIdSavedHint"
        ? `Saved ID: ${values?.masked ?? ""}`
        : key === "applicant.personalIdInvalidFormat"
          ? `Enter a valid ID matching example ${values?.example ?? ""}.`
          : key === "applicant.invalidLinkedinProfile"
            ? "Enter a valid HTTPS LinkedIn public profile URL in the /in/ format."
            : key === "applicant.invalidYearsExperience"
              ? "Enter a whole number from 0 to 80."
              : key,
  }),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const country: CountryRule = {
  country: "IN",
  country_name: "India",
  authority_label: "Medical Council",
  number_label: "Registration number",
  number_pattern: null,
  requires_expiry: true,
  requires_license_document: true,
  requires_identity_document: true,
  extra_fields: [{ key: "state_code", label: "State code", required: true }],
  requires_personal_id: true,
  id_types: [],
  active: true,
};

const idTypes: CountryIdTypesResponse = {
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
};

const profession: ProfessionConfig = {
  code: "physician",
  label: "Physician",
  requires_credentials: true,
  active: true,
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;
const onPatch = vi.fn();

function renderFields(
  overrides: Partial<IndividualProviderFieldsProps> = {},
) {
  const form: PhysicianApplicationDraftInput = {
    profession: "physician",
    country: "IN",
    full_name: "A Provider",
    email: "provider@example.test",
    phone: "+911234567890",
    specialty: "General practice",
    qualification: "MBBS",
    years_experience: 8,
    bio: "Provider biography",
    registration_authority: "Medical Council",
    registration_number: "REG123",
    registration_issued_on: "2020-01-01",
    registration_expires_on: "2030-01-01",
    personal_id_type: "pan",
    personal_id_document_id: "saved-id-document",
  };
  const props: IndividualProviderFieldsProps = {
    form,
    locked: false,
    professions: [profession],
    countries: [country],
    selectedProfession: profession,
    selectedCountry: country,
    idTypes,
    idTypesLoading: false,
    idTypesError: false,
    maskedPersonalId: "XXXXX1234X",
    savedPersonalIdType: "pan",
    savedPersonalIdCountry: "IN",
    savedPersonalIdDocumentId: "saved-id-document",
    onPatch,
    onRetryIdTypes: vi.fn(),
    uploadControl: (id, label, _kind, documentId, required) => (
      <label key={id} htmlFor={id}>
        {label}
        <input
          id={id}
          type="file"
          required={required && !documentId}
        />
      </label>
    ),
    ...overrides,
  };
  return <IndividualProviderFields {...props} />;
}

beforeEach(() => {
  onPatch.mockReset();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("IndividualProviderFields", () => {
  it("normalizes legacy backend document fields to frontend document IDs", () => {
    expect(normalizeServerIssueField("license_document_url")).toBe("license_document_id");
    expect(normalizeServerIssueField("identity_document_url")).toBe("identity_document_id");
  });

  it("renders profile, Track A, country requirements, and a masked personal ID", async () => {
    await act(async () => root?.render(renderFields()));

    expect(container?.querySelector<HTMLInputElement>('input[type="email"]')?.value).toBe(
      "provider@example.test",
    );
    expect(container?.querySelector<HTMLInputElement>('input[type="tel"]')?.value).toBe(
      "+911234567890",
    );
    expect(container?.textContent).toContain("applicant.trackATitle");
    expect(container?.textContent).toContain("State code");
    expect(container?.textContent).toContain("XXXXX1234X");
    expect(
      container?.querySelector<HTMLInputElement>('input[autocomplete="off"]')
        ?.value,
    ).toBe("");
    expect(container?.querySelector("#identity-document")).toBeNull();
    expect(
      Array.from(container?.querySelectorAll('input[type="file"]') ?? [])
        .filter((input) => (input as HTMLInputElement).required),
    ).toHaveLength(1);
  });

  it("shows profile limits and inline invalid LinkedIn and experience feedback", async () => {
    const invalidProfileForm: PhysicianApplicationDraftInput = {
      profession: "physician",
      country: "IN",
      full_name: "A Provider",
      email: "provider@example.test",
      phone: "+911234567890",
      specialty: "General practice",
      qualification: "MBBS",
      linkedin_url: "https://linkedin.com/company/acme",
      years_experience: 81,
      bio: "x".repeat(4001),
    };
    await act(async () =>
      root?.render(
        renderFields({
          form: invalidProfileForm,
        }),
      ),
    );

    expect(container?.textContent).toContain("Enter a valid HTTPS LinkedIn public profile");
    expect(container?.textContent).toContain("Enter a whole number from 0 to 80.");
    const experienceInput = container?.querySelector<HTMLInputElement>('input[max="80"]');
    expect(experienceInput?.getAttribute("step")).toBe("1");
    const bioInput = container?.querySelector("textarea");
    expect(bioInput?.getAttribute("maxlength")).toBe("4000");
  });

  it("shows inline format feedback and uppercases uppercase-only ID formats", async () => {
    const form: PhysicianApplicationDraftInput = {
      profession: "physician",
      country: "IN",
      personal_id_type: "pan",
      personal_id_number: "ABCDE123F",
    };
    await act(async () =>
      root?.render(
        renderFields({
          form,
          maskedPersonalId: null,
          savedPersonalIdType: null,
          savedPersonalIdCountry: null,
          savedPersonalIdDocumentId: null,
        }),
      ),
    );

    const personalIdInput = container?.querySelector<HTMLInputElement>(
      'input[autocomplete="off"]',
    );
    expect(personalIdInput?.hasAttribute("pattern")).toBe(false);
    expect(personalIdInput?.getAttribute("aria-invalid")).toBe("true");
    expect(container?.textContent).toContain(
      "Enter a valid ID matching example ABCDE1234F.",
    );

    await act(async () => {
      if (!personalIdInput) throw new Error("Personal ID field was not rendered.");
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(personalIdInput, "abcde1234f");
      personalIdInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onPatch).toHaveBeenCalledWith({
      personal_id_number: "ABCDE1234F",
    });
  });

  it("renders generic identity upload when personal ID does not collect a document", async () => {
    await act(async () =>
      root?.render(
        renderFields({
          selectedCountry: {
            ...country,
            requires_personal_id: false,
            requires_identity_document: true,
          },
          idTypes: { country: "IN", required: false, id_types: [] },
          maskedPersonalId: null,
          form: {
            profession: "physician",
            country: "IN",
          },
        }),
      ),
    );

    expect(container?.querySelector("#identity-document")).not.toBeNull();
  });

  it("clears country-bound credentials when the applicant changes country", async () => {
    await act(async () => root?.render(renderFields()));
    const countrySelect = container?.querySelectorAll("select")[1];

    await act(async () => {
      if (!countrySelect) throw new Error("Country field was not rendered.");
      Object.defineProperty(countrySelect, "value", { value: "US" });
      countrySelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(onPatch).toHaveBeenCalledWith(
      expect.objectContaining({
        country: "US",
        registration_number: null,
        license_document_id: null,
        identity_document_id: null,
        personal_id_type: null,
        personal_id_document_id: null,
        personal_id_number: undefined,
      }),
    );
  });

  it("clears profession-specific credential fields when the applicant changes profession", async () => {
    await act(async () =>
      root?.render(
        renderFields({
          professions: [
            profession,
            { ...profession, code: "coach", label: "Coach", requires_credentials: false },
          ],
        }),
      ),
    );
    const professionSelect = container?.querySelector("select");

    await act(async () => {
      if (!professionSelect) throw new Error("Profession field was not rendered.");
      Object.defineProperty(professionSelect, "value", { value: "coach" });
      professionSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(onPatch).toHaveBeenCalledWith(
      expect.objectContaining({
        profession: "coach",
        registration_number: null,
        license_document_id: null,
        certification_name: null,
        certificate_document_id: null,
      }),
    );
    expect(onPatch.mock.calls[0][0]).not.toHaveProperty("personal_id_type");
    expect(onPatch.mock.calls[0][0]).not.toHaveProperty(
      "personal_id_document_id",
    );
  });

  it("leaves an optional Personal ID section unmounted when no ID rules are usable", async () => {
    await act(async () =>
      root?.render(
        renderFields({
          form: { country: "AU", profession: "physician" },
          selectedCountry: {
            ...country,
            country: "AU",
            country_name: "Australia",
            requires_personal_id: false,
            requires_identity_document: false,
          },
          idTypes: undefined,
          idTypesError: false,
          maskedPersonalId: null,
        }),
      ),
    );

    expect(container?.textContent).not.toContain("PAN");
    expect(container?.textContent).not.toContain("applicant.personalIdTitle");
    expect(container?.querySelector('select option[value="pan"]')).toBeNull();
  });

  it("makes the Track A registration issue date optional and clears saved value with null", async () => {
    await act(async () => root?.render(renderFields()));
    const issuedDate = container?.querySelectorAll<HTMLInputElement>(
      'input[type="date"]',
    )[0];

    expect(issuedDate?.required).toBe(false);

    await act(async () => {
      if (!issuedDate) throw new Error("Registration issue date was not rendered.");
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(issuedDate, "");
      issuedDate.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect(onPatch).toHaveBeenCalledWith({ registration_issued_on: null });
  });

  it("clears saved registration, certification, and Personal-ID dates with null", async () => {
    await act(async () =>
      root?.render(
        renderFields({
          form: {
            country: "IN",
            profession: "physician",
            registration_issued_on: "2020-01-01",
            registration_expires_on: "2030-01-01",
            personal_id_type: "pan",
            personal_id_expires_on: "2030-01-01",
            personal_id_document_id: "saved-id-document",
          },
          idTypes: {
            ...idTypes,
            id_types: [
              { ...idTypes.id_types[0], requires_expiry: true },
            ],
          },
        }),
      ),
    );
    const trackADates = container?.querySelectorAll<HTMLInputElement>(
      'input[type="date"]',
    );
    if (!trackADates || trackADates.length < 3) {
      throw new Error("Track A expiry date inputs were not rendered.");
    }

    for (const [input, field] of [
      [trackADates[1], "registration_expires_on"],
      [trackADates[2], "personal_id_expires_on"],
    ] as const) {
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set?.call(input, "");
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(onPatch).toHaveBeenLastCalledWith({ [field]: null });
    }

    onPatch.mockClear();
    const trackBProfession = {
      ...profession,
      requires_credentials: false,
    };
    await act(async () =>
      root?.render(
        renderFields({
          selectedProfession: trackBProfession,
          form: {
            certification_issued_on: "2020-01-01",
            certification_expires_on: "2030-01-01",
          },
        }),
      ),
    );
    const trackBDates = container?.querySelectorAll<HTMLInputElement>(
      'input[type="date"]',
    );
    if (!trackBDates || trackBDates.length < 2) {
      throw new Error("Track B date inputs were not rendered.");
    }

    for (const [input, field] of [
      [trackBDates[0], "certification_issued_on"],
      [trackBDates[1], "certification_expires_on"],
    ] as const) {
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set?.call(input, "");
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(onPatch).toHaveBeenLastCalledWith({ [field]: null });
    }
  });

  it("clears the Personal-ID expiry when changing ID types", async () => {
    await act(async () =>
      root?.render(
        renderFields({
          form: {
            country: "IN",
            profession: "physician",
            personal_id_type: "pan",
            personal_id_expires_on: "2030-01-01",
          },
          idTypes: {
            ...idTypes,
            id_types: [
              { ...idTypes.id_types[0], requires_expiry: true },
              {
                ...idTypes.id_types[0],
                code: "passport",
                label: "Passport",
                example: "A1234567",
              },
            ],
          },
        }),
      ),
    );
    const typeSelect = Array.from(
      container?.querySelectorAll<HTMLSelectElement>("select") ?? [],
    ).find((select) => select.querySelector('option[value="passport"]'));
    if (!typeSelect) throw new Error("Personal-ID type selector was not rendered.");

    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        "value",
      )?.set?.call(typeSelect, "passport");
      typeSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(onPatch).toHaveBeenCalledWith(
      expect.objectContaining({ personal_id_expires_on: null }),
    );
  });

  it("renders Track B fields instead of licensed-registration fields", async () => {
    const certificateProfession = {
      ...profession,
      requires_credentials: false,
    };
    await act(async () =>
      root?.render(
        renderFields({ selectedProfession: certificateProfession }),
      ),
    );

    expect(container?.textContent).toContain("applicant.trackBTitle");
    expect(container?.querySelector('input[value="REG123"]')).toBeNull();
    expect(container?.textContent).toContain("applicant.certName");
    expect(container?.textContent).toContain("applicant.issuingOrg");
    expect(container?.querySelector("#identity-document-b")).toBeNull();
  });

  it("renders generic identity upload for Track B when country omits both identity and personal ID documents", async () => {
    const certificateProfession = {
      ...profession,
      requires_credentials: false,
    };
    await act(async () =>
      root?.render(
        renderFields({
          selectedProfession: certificateProfession,
          selectedCountry: {
            ...country,
            requires_identity_document: false,
            requires_personal_id: false,
          },
          idTypes: { country: "IN", required: false, id_types: [] },
          maskedPersonalId: null,
          form: {
            profession: "physician",
            country: "IN",
          },
        }),
      ),
    );

    expect(container?.querySelector("#identity-document-b")).not.toBeNull();
  });

  it("hides country extra fields for Track B and always renders certificate upload", async () => {
    const certificateProfession = {
      ...profession,
      requires_credentials: false,
    };
    await act(async () =>
      root?.render(
        renderFields({
          selectedProfession: certificateProfession,
          selectedCountry: {
            ...country,
            requires_license_document: false,
            requires_identity_document: false,
            requires_personal_id: false,
            extra_fields: [{ key: "state_code", label: "State code", required: true }],
          },
          idTypes: { country: "IN", required: false, id_types: [] },
          maskedPersonalId: null,
          form: {
            profession: "coach",
            country: "IN",
          },
        }),
      ),
    );

    expect(container?.textContent).not.toContain("State code");
    expect(container?.querySelector("#certificate-document")).not.toBeNull();
  });
});
