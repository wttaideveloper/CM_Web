/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PhysicianApplication } from "@ihp/physician-onboarding/types";
import {
  getPortalAccessResultMessage,
  ProviderPortalAccessPanel,
} from "./ProviderPortalAccessPanel";

const mocks = vi.hoisted(() => ({
  tenantsQuery: {
    data: undefined as
      | {
          items: Array<{
            id: string;
            name: string;
            slug: string;
            plan: string;
            status: string;
            createdAt: string | null;
            lastActivatedAt: string | null;
          }>;
          total: number;
        }
      | undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  mutate: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: mocks.mutate, isPending: false }),
  useQueryClient: () => ({
    setQueryData: vi.fn(),
    invalidateQueries: vi.fn(),
  }),
}));

vi.mock("@ihp/platform-enterprises", () => ({
  usePlatformTenants: () => mocks.tenantsQuery,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("../SearchableSelectField", () => ({
  default: ({
    value,
    options,
    onChange,
    id,
  }: {
    value: string;
    options: Array<{ value: string; label: string }>;
    onChange: (value: string) => void;
    id?: string;
  }) => (
    <select
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Choose organization</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const application: PhysicianApplication = {
  id: "application-1",
  status: "approved",
  portal_access: "not_set_up",
  can_edit: false,
  can_submit: false,
  missing: [],
  documents: [],
  history: [],
  created_at: "2026-12-20T00:00:00Z",
  updated_at: "2026-12-20T00:00:00Z",
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mocks.tenantsQuery = {
    data: {
      items: [
        {
          id: "461edc2d-0de9-4246-9c99-b240f84576bd",
          name: "Onboard One",
          slug: "onboard-one",
          plan: "starter",
          status: "active",
          createdAt: null,
          lastActivatedAt: null,
        },
      ],
      total: 1,
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  };
  mocks.mutate.mockReset();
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

describe("ProviderPortalAccessPanel", () => {
  it("uses the returned backend state to choose honest success or failure feedback", () => {
    expect(getPortalAccessResultMessage("active")).toEqual({
      key: "portalAccess.result.active",
      isError: false,
    });
    expect(getPortalAccessResultMessage("pending")).toEqual({
      key: "portalAccess.result.pending",
      isError: false,
    });
    expect(getPortalAccessResultMessage("failed")).toEqual({
      key: "portalAccess.provisioningFailed",
      isError: true,
    });
    expect(getPortalAccessResultMessage("unknown")).toEqual({
      key: "portalAccess.result.unknown",
      isError: false,
    });
  });

  it("selects an Identity tenant by name and submits its UUID", async () => {
    await act(async () => root?.render(<ProviderPortalAccessPanel application={application} />));
    const linkButton = Array.from(container?.querySelectorAll("button") ?? []).find(
      (button) => button.textContent === "portalAccess.link",
    );
    await act(async () => linkButton?.click());

    expect(container?.textContent).toContain("Onboard One");
    expect(container?.querySelector("#identity-tenant-id-application-1")).toBeNull();

    const tenantSelect = container?.querySelector<HTMLSelectElement>(
      "#identity-tenant-select-application-1",
    );
    await act(async () => {
      if (!tenantSelect) throw new Error("Identity tenant selector was not rendered.");
      tenantSelect.value = "461edc2d-0de9-4246-9c99-b240f84576bd";
      tenantSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const form = container?.querySelector("form");
    await act(async () => {
      form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(mocks.mutate).toHaveBeenCalledWith(
      "461edc2d-0de9-4246-9c99-b240f84576bd",
    );
  });

  it("shows manual tenant ID input only when the Identity tenant list fails", async () => {
    mocks.tenantsQuery = {
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    };
    await act(async () => root?.render(<ProviderPortalAccessPanel application={application} />));
    const linkButton = Array.from(container?.querySelectorAll("button") ?? []).find(
      (button) => button.textContent === "portalAccess.link",
    );
    await act(async () => linkButton?.click());

    expect(container?.querySelector("#identity-tenant-id-application-1")).not.toBeNull();
    expect(container?.querySelector("#identity-tenant-select-application-1")).toBeNull();
  });
});
