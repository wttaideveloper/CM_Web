/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IndividualProviderFields } from "./IndividualProviderFields";
import type { IndividualProviderFieldsProps } from "./IndividualProviderFields";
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
        registration_number: "",
        license_document_id: undefined,
        personal_id_number: undefined,
      }),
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
});
