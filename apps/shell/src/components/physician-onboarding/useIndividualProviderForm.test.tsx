/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getVisibleProviderApplicationNotice,
  useIndividualProviderForm,
} from "./useIndividualProviderForm";
import { PhysicianServiceError } from "@ihp/physician-onboarding/service";
import type { PhysicianApplication } from "@ihp/physician-onboarding/types";

const mocks = vi.hoisted(() => ({
  authUser: {
    fullName: "Dr. Meera Nair",
    email: "meera@clinic.example",
  } as { fullName?: string; email?: string } | null,
  application: null as PhysicianApplication | null,
  idTypes: {
    country: "IN",
    required: false,
    id_types: [],
  } as { country: string; required: boolean; id_types: [] } | null,
  queryError: null as unknown,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQuery: () => ({
    data: mocks.idTypes,
    isLoading: false,
    isError: Boolean(mocks.queryError),
    error: mocks.queryError,
    refetch: vi.fn(),
  }),
  useQueryClient: () => ({ setQueryData: vi.fn() }),
}));
vi.mock("@ihp/auth", () => ({
  useOptionalAuth: () => (mocks.authUser ? { user: mocks.authUser } : null),
}));
vi.mock("./useProviderApplicationData", () => ({
  retryPhysicianQuery: vi.fn(),
  useProviderApplicationData: () => ({
    professionsQuery: { data: [], isLoading: false, isError: false, error: null, refetch: vi.fn() },
    countriesQuery: { data: [], isLoading: false, isError: Boolean(mocks.queryError), error: mocks.queryError, refetch: vi.fn() },
    applicationQuery: {
      data: mocks.application,
      isLoading: false,
      isError: Boolean(mocks.queryError),
      error: mocks.queryError,
      refetch: vi.fn(),
    },
  }),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function HookHarness() {
  const {
    form,
    patch,
    locked,
    application,
    idTypesCountryMismatch,
    personalIdConfigurationUnavailable,
    applicationRequiresSignIn,
    isStartingNewDraft,
    startNewApplication,
  } = useIndividualProviderForm("/auth/login");
  return (
    <div>
      <span data-testid="full-name">{form.full_name ?? ""}</span>
      <span data-testid="email">{form.email ?? ""}</span>
      <span data-testid="locked">{String(locked)}</span>
      <span data-testid="review-note">{application?.review_note ?? ""}</span>
      <span data-testid="application-status">{application?.status ?? ""}</span>
      <span data-testid="id-country-mismatch">{String(idTypesCountryMismatch)}</span>
      <span data-testid="id-types-block-submit">{String(personalIdConfigurationUnavailable)}</span>
      <span data-testid="requires-sign-in">{String(applicationRequiresSignIn)}</span>
      <span data-testid="starting-new-draft">{String(isStartingNewDraft)}</span>
      <button
        type="button"
        onClick={() => patch({ full_name: "Dr. Meera Edited" })}
      >
        Edit name
      </button>
      <button type="button" onClick={startNewApplication}>
        Start new application
      </button>
    </div>
  );
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mocks.authUser = { fullName: "Dr. Meera Nair", email: "meera@clinic.example" };
  mocks.application = null;
  mocks.idTypes = { country: "IN", required: false, id_types: [] };
  mocks.queryError = null;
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

describe("useIndividualProviderForm auth prefill", () => {
  it("hides stale submission notices after the backend status changes", () => {
    expect(
      getVisibleProviderApplicationNotice("submittedSuccess", "approved"),
    ).toBeNull();
    expect(
      getVisibleProviderApplicationNotice("submittedSuccess", "submitted"),
    ).toBe("submittedSuccess");
    expect(
      getVisibleProviderApplicationNotice("draftSaved", "approved"),
    ).toBe("draftSaved");
  });

  it("pre-fills full_name and email from auth user on a fresh draft", async () => {
    await act(async () => {
      root?.render(<HookHarness />);
    });

    expect(
      container?.querySelector('[data-testid="full-name"]')?.textContent,
    ).toBe("Dr. Meera Nair");
    expect(container?.querySelector('[data-testid="email"]')?.textContent).toBe(
      "meera@clinic.example",
    );

    const editButton = container?.querySelector<HTMLButtonElement>("button");
    await act(async () => {
      editButton?.click();
    });

    expect(
      container?.querySelector('[data-testid="full-name"]')?.textContent,
    ).toBe("Dr. Meera Edited");
    expect(container?.querySelector('[data-testid="email"]')?.textContent).toBe(
      "meera@clinic.example",
    );
  });

  it("prefers saved application values over auth defaults", async () => {
    mocks.application = {
      id: "app-1",
      status: "draft",
      can_edit: true,
      can_submit: false,
      missing: [],
      full_name: "Saved Name",
      email: "saved@clinic.example",
      documents: [],
      history: [],
      created_at: "2026-12-20T00:00:00Z",
      updated_at: "2026-12-20T00:00:00Z",
    };

    await act(async () => {
      root?.render(<HookHarness />);
    });

    expect(
      container?.querySelector('[data-testid="full-name"]')?.textContent,
    ).toBe("Saved Name");
    expect(container?.querySelector('[data-testid="email"]')?.textContent).toBe(
      "saved@clinic.example",
    );
  });

  it("locks suspended applications and preserves the suspension reason", async () => {
    mocks.application = {
      id: "app-1",
      status: "suspended",
      can_edit: false,
      can_submit: false,
      missing: [],
      full_name: "Saved Name",
      email: "saved@clinic.example",
      review_note: "Credential expired.",
      documents: [],
      history: [],
      created_at: "2026-12-20T00:00:00Z",
      updated_at: "2026-12-20T00:00:00Z",
    };

    await act(async () => {
      root?.render(<HookHarness />);
    });

    expect(container?.querySelector('[data-testid="locked"]')?.textContent).toBe("true");
    expect(container?.querySelector('[data-testid="review-note"]')?.textContent).toBe(
      "Credential expired.",
    );
  });

  it("keeps rejected applications read-only until a separate new draft is started", async () => {
    mocks.application = {
      id: "rejected-application",
      status: "rejected",
      can_edit: false,
      can_submit: false,
      missing: [],
      full_name: "Rejected Applicant Name",
      documents: [],
      history: [],
      created_at: "2026-12-20T00:00:00Z",
      updated_at: "2026-12-20T00:00:00Z",
    };

    await act(async () => root?.render(<HookHarness />));

    expect(container?.querySelector('[data-testid="locked"]')?.textContent).toBe("true");
    expect(container?.querySelector('[data-testid="application-status"]')?.textContent).toBe("rejected");
    expect(container?.querySelector('[data-testid="full-name"]')?.textContent).toBe(
      "Rejected Applicant Name",
    );

    const startButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "Start new application");
    await act(async () => startButton?.click());

    expect(container?.querySelector('[data-testid="locked"]')?.textContent).toBe("false");
    expect(container?.querySelector('[data-testid="application-status"]')?.textContent).toBe("");
    expect(container?.querySelector('[data-testid="starting-new-draft"]')?.textContent).toBe("true");
    expect(container?.querySelector('[data-testid="full-name"]')?.textContent).toBe(
      "Dr. Meera Nair",
    );
  });

  it("blocks submission when ID types are returned for a different country", async () => {
    mocks.application = {
      id: "application-au",
      status: "draft",
      can_edit: true,
      can_submit: true,
      missing: [],
      country: "AU",
      documents: [],
      history: [],
      created_at: "2026-12-20T00:00:00Z",
      updated_at: "2026-12-20T00:00:00Z",
    };
    mocks.idTypes = {
      country: "IN",
      required: true,
      id_types: [],
    };

    await act(async () => root?.render(<HookHarness />));

    expect(container?.querySelector('[data-testid="id-country-mismatch"]')?.textContent).toBe("true");
    expect(container?.querySelector('[data-testid="id-types-block-submit"]')?.textContent).toBe("true");
  });

  it("recognizes an unauthorized initial query as requiring sign-in", async () => {
    mocks.queryError = new PhysicianServiceError(401, {
      code: "UNAUTHORIZED",
      message: "Session expired.",
    });

    await act(async () => root?.render(<HookHarness />));

    expect(
      container?.querySelector('[data-testid="requires-sign-in"]')?.textContent,
    ).toBe("true");
  });
});
