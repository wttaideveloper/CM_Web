/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  retryIdTypes: vi.fn(),
  applicationRequiresSignIn: false,
  hasQueryError: false,
  loading: false,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@ihp/auth", () => ({
  RequireAuthenticated: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

vi.mock("@ihp/ui", () => ({
  StatusPill: () => null,
}));

vi.mock("./IndividualProviderFields", () => ({
  IndividualProviderFields: () => null,
}));
vi.mock("./IndividualProviderIssueList", () => ({
  IndividualProviderIssueList: () => null,
}));
vi.mock("./ProviderConsentsSection", () => ({
  ProviderConsentsSection: () => null,
}));
vi.mock("./ProviderVerificationFeeCard", () => ({
  ProviderVerificationFeeCard: () => null,
}));
vi.mock("./ProviderPortalAccessStatus", () => ({
  ProviderPortalAccessStatus: () => null,
}));
vi.mock("./useIndividualProviderForm", () => ({
  useIndividualProviderForm: () => ({
    application: null,
    form: { country: "AU", profession: "physician" },
    professions: [{ code: "physician" }],
    countries: [{ country: "AU" }],
    selectedProfession: undefined,
    selectedCountry: undefined,
    idTypesQuery: {
      data: { country: "IN", required: false, id_types: [] },
      isLoading: false,
      isError: false,
      refetch: mocks.retryIdTypes,
    },
    locked: false,
    fieldsLocked: false,
    uploadingKind: null,
    error: null,
    notice: null,
    loading: mocks.loading,
    hasQueryError: mocks.hasQueryError,
    applicationRequiresSignIn: mocks.applicationRequiresSignIn,
    personalIdConfigurationUnavailable: true,
    idTypesCountryMismatch: true,
    retryIdTypes: mocks.retryIdTypes,
    isStartingNewDraft: false,
    applicationIssues: [],
    saveMutation: { isPending: false, mutate: vi.fn() },
    submitMutation: { isPending: false, mutate: vi.fn() },
    submitServerErrors: [],
    uploadControl: vi.fn(),
    handleApplicationSubmit: vi.fn(),
    startNewApplication: vi.fn(),
    retryQueries: vi.fn(),
    patch: vi.fn(),
  }),
}));

import { IndividualProviderForm } from "./IndividualProviderForm";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mocks.retryIdTypes.mockReset();
  mocks.applicationRequiresSignIn = false;
  mocks.hasQueryError = false;
  mocks.loading = false;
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

describe("IndividualProviderForm country ID configuration notice", () => {
  it("shows a blocking mismatch and retry when the Personal ID fields are not mounted", async () => {
    await act(async () => root?.render(<IndividualProviderForm />));

    expect(container?.querySelector('[role="alert"]')?.textContent).toContain(
      "applicant.personalIdCountryMismatch",
    );
    expect(container?.textContent).not.toContain("applicant.personalIdTitle");

    const retryButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "common.retry");
    await act(async () => retryButton?.click());

    expect(mocks.retryIdTypes).toHaveBeenCalledOnce();
  });
});

describe("IndividualProviderForm sign-in recovery", () => {
  it("shows a sign-in CTA with the provider return path instead of a loading skeleton", async () => {
    mocks.applicationRequiresSignIn = true;
    mocks.hasQueryError = true;
    mocks.loading = true;

    await act(async () => root?.render(<IndividualProviderForm />));

    expect(container?.querySelector('[role="alert"]')?.textContent).toContain(
      "applicant.sessionExpired",
    );
    const signInLink = container?.querySelector<HTMLAnchorElement>("a");
    expect(signInLink?.textContent).toBe("chrome.signIn");
    expect(signInLink?.getAttribute("href")).toBe(
      "/auth/login?return_to=%2Fonboarding%2Findividual",
    );
    expect(container?.querySelector('[role="status"]')).toBeNull();
  });

  it("continues rendering a fresh draft when no application is present", async () => {
    await act(async () => root?.render(<IndividualProviderForm />));

    expect(container?.querySelector("h1")?.textContent).toBe("applicant.title");
    expect(container?.textContent).toContain("applicant.saveDraft");
    expect(container?.textContent).toContain("applicant.submit");
  });
});
