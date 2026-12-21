/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getVisibleProviderApplicationNotice,
  useIndividualProviderForm,
} from "./useIndividualProviderForm";
import type { PhysicianApplication } from "@ihp/physician-onboarding/types";

const mocks = vi.hoisted(() => ({
  authUser: {
    fullName: "Dr. Meera Nair",
    email: "meera@clinic.example",
  } as { fullName?: string; email?: string } | null,
  application: null as PhysicianApplication | null,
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
    data: { country: "IN", required: false, id_types: [] },
    isLoading: false,
    isError: false,
    error: null,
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
    countriesQuery: { data: [], isLoading: false, isError: false, error: null, refetch: vi.fn() },
    applicationQuery: {
      data: mocks.application,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    },
  }),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function HookHarness() {
  const { form, patch } = useIndividualProviderForm("/auth/login");
  return (
    <div>
      <span data-testid="full-name">{form.full_name ?? ""}</span>
      <span data-testid="email">{form.email ?? ""}</span>
      <button
        type="button"
        onClick={() => patch({ full_name: "Dr. Meera Edited" })}
      >
        Edit name
      </button>
    </div>
  );
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mocks.authUser = { fullName: "Dr. Meera Nair", email: "meera@clinic.example" };
  mocks.application = null;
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
});
