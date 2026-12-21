/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TenantApplicationsScreen from "./TenantApplicationsScreen";

const mocks = vi.hoisted(() => ({
  applications: [
    {
      id: "11111111-2222-3333-4444-555555555555",
      ownerFullName: "Jordan Owner",
      ownerEmail: "jordan@clinic.test",
      ownerPhone: "+15551234567",
      name: "Sunrise Clinic",
      tenantName: "Sunrise Clinic",
      slug: "sunrise-clinic",
      module: "enterprise",
      plan: "pro",
      status: "under_review",
      industryType: "Clinic",
      companySize: "10-50",
      country: "US",
      submittedAt: "2026-12-20T00:00:00Z",
      reviewedAt: null,
      reviewNotes: null,
      tenantId: null,
      documents: [],
    },
  ],
  selectedId: null as string | null,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQuery: ({ queryKey }: { queryKey: readonly unknown[] }) => {
    const scope = String(queryKey[2] ?? queryKey[1] ?? "");
    if (scope === "list") {
      return {
        data: { data: mocks.applications },
        isLoading: false,
        isFetching: false,
        error: null,
        refetch: vi.fn(),
      };
    }
    if (scope === "super-admin-session") {
      return {
        data: { user: { id: "admin-1" } },
        isLoading: false,
        error: null,
      };
    }
    return {
      data: mocks.applications[0] ? { data: mocks.applications[0] } : undefined,
      isLoading: false,
      error: null,
    };
  },
  useQueryClient: () => ({
    setQueryData: vi.fn(),
    invalidateQueries: vi.fn(),
  }),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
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

describe("TenantApplicationsScreen", () => {
  it("renders the unified eyebrow header, searchable status filter, helpers, and confirmation dialog", async () => {
    await act(async () => {
      root?.render(<TenantApplicationsScreen />);
    });

    expect(container?.textContent).toContain("tenantApplications.eyebrow");
    expect(container?.textContent).toContain("tenantApplications.filterStatusHelp");
    expect(container?.textContent).toContain("Sunrise Clinic");
    expect(container?.querySelector('input[role="combobox"]')).not.toBeNull();

    const appButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent?.includes("Sunrise Clinic"));
    await act(async () => {
      appButton?.click();
    });

    expect(container?.textContent).toContain("tenantApplications.reviewNotesHelp");
    expect(container?.textContent).toContain("tenantApplications.approveHelp");
    expect(container?.textContent).toContain("tenantApplications.rejectHelp");

    const approveButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) =>
      button.textContent?.includes("tenantApplications.approve"),
    );
    await act(async () => {
      approveButton?.click();
    });

    expect(container?.querySelector('[role="alertdialog"]')).not.toBeNull();
  });
});
