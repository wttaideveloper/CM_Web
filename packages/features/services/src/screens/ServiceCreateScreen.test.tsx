/** @vitest-environment jsdom */

import React, { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createService: vi.fn(),
  getEnterprises: vi.fn(),
  getEnterpriseLocations: vi.fn(),
  createDynamicAttribute: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => ({
      "services.isConsultationLabel": "This is a consultation service",
      "services.isConsultationHelp": "Enables the platform Free First Consultation rule for this service.",
      "services.loadingEligibleProviders": "Loading eligible providers...",
      "services.selectProvider": "Select provider/instructor",
      "services.noEligibleProvidersOption": "No eligible providers available",
      "services.providerOptionsUnavailable": "Eligible providers could not be loaded",
      "services.noEligibleProviders": "No eligible providers are currently available. Provider assignment is optional; saving without one will leave this service unassigned.",
      "services.providerAssignmentOptional": "Provider assignment is optional. If you save without selecting a provider, this service will remain unassigned.",
      "services.providerOptionsLoadFailed": "Eligible providers could not be loaded. Refresh and try again. If you save without an assignment, this service will remain unassigned.",
      "services.providerNotApproved": "This provider application is not approved, so no providers are eligible.",
    }[key] ?? key),
  }),
}));
vi.mock("@ihp/attributes", () => ({ createDynamicAttribute: mocks.createDynamicAttribute }));
vi.mock("@ihp/enterprises", () => ({
  getEnterprises: mocks.getEnterprises,
  getEnterpriseLocations: mocks.getEnterpriseLocations,
}));
vi.mock("@ihp/shared", () => ({ formatCurrency: (value: number) => String(value) }));
vi.mock("@ihp/commerce", () => ({
  getTaxClassCatalog: async () => ({ items: [], require_tax_class: false }),
  listCurrencies: async () => ({ items: [{ code: "USD", is_active: true }] }),
}));
vi.mock("../services/service.service", () => ({ createService: mocks.createService }));
vi.mock("./ServiceBannerImageField", () => ({ ServiceBannerImageField: () => <div aria-label="service-banner" /> }));

import ServiceCreateScreen from "./ServiceCreateScreen";

(globalThis as Record<string, unknown>).React = React;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let queryClient: QueryClient | null = null;

beforeEach(() => {
  mocks.getEnterprises.mockResolvedValue([]);
  mocks.getEnterpriseLocations.mockResolvedValue([]);
  mocks.createService.mockResolvedValue({ id: "service-1" });
  mocks.createDynamicAttribute.mockResolvedValue({});
  mocks.push.mockReset();
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  queryClient = null;
  vi.clearAllMocks();
});

async function renderScreen(
  providerOptionsLoader?: () => Promise<{ id: string; userId: string; fullName: string; businessType?: "individual_provider" | "organisation" }[]>,
) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root?.render(
      <QueryClientProvider client={queryClient!}>
        <ServiceCreateScreen
          mode="enterprise-admin"
          enterpriseId="enterprise-1"
          enterpriseName="Enterprise One"
          tenantId="tenant-1"
          providerOptionsLoader={providerOptionsLoader}
        />
      </QueryClientProvider>,
    );
  });
}

async function waitForText(text: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (container?.textContent?.includes(text)) return;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
  throw new Error(`Timed out waiting for text: ${text}`);
}

function button(label: string): HTMLButtonElement {
  const result = Array.from(container?.querySelectorAll("button") ?? []).find((item) => item.textContent?.trim() === label);
  if (!(result instanceof HTMLButtonElement)) throw new Error(`Missing button: ${label}`);
  return result;
}

describe("Service Create advanced availability", () => {
  it("renders default-null controls and supports adding, editing and removing blocked periods", async () => {
    await renderScreen();
    await act(async () => button("Availability").click());

    expect(container?.textContent).toContain("Minimum booking notice (minutes)");
    expect(container?.textContent).toContain("Maximum advance booking (days)");
    expect(container?.textContent).toContain("platform default: 60 minutes notice and 60 days");
    expect(container?.textContent).toContain("No blocked periods configured.");

    await act(async () => button("Add blocked period").click());
    expect(container?.querySelectorAll("input[type='date']")).toHaveLength(2);
    expect(container?.querySelectorAll("input[type='time']")).toHaveLength(2);

    const dateInputs = Array.from(container?.querySelectorAll("input[type='date']") ?? []) as HTMLInputElement[];
    const timeInputs = Array.from(container?.querySelectorAll("input[type='time']") ?? []) as HTMLInputElement[];
    await act(async () => {
      dateInputs[0]!.value = "2026-12-25";
      dateInputs[0]!.dispatchEvent(new Event("change", { bubbles: true }));
      dateInputs[1]!.value = "2026-12-25";
      dateInputs[1]!.dispatchEvent(new Event("change", { bubbles: true }));
      timeInputs[0]!.value = "09:00";
      timeInputs[0]!.dispatchEvent(new Event("change", { bubbles: true }));
      timeInputs[1]!.value = "17:00";
      timeInputs[1]!.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container?.textContent).toContain("Remove");
    await act(async () => button("Remove").click());
    expect(container?.textContent).toContain("No blocked periods configured.");
    expect(mocks.createService).not.toHaveBeenCalled();
  });

  it("does not expose approval controls or an availability-impact request during creation", async () => {
    await renderScreen();
    expect(container?.textContent).not.toContain("Booking Approval Required");
    expect(container?.textContent).not.toContain("Check Booking Impact");
    expect(mocks.createService).not.toHaveBeenCalled();
  });

  it("explains that an empty provider list is optional and saves unassigned", async () => {
    await renderScreen(async () => []);
    await waitForText("No eligible providers are currently available");

    expect(container?.textContent).toContain("saving without one will leave this service unassigned");
    const providerSelect = Array.from(container?.querySelectorAll("select") ?? []).find((select) =>
      Array.from(select.options).some((option) => option.textContent?.includes("No eligible providers available")),
    );
    expect(providerSelect).toBeInstanceOf(HTMLSelectElement);
    expect((providerSelect as HTMLSelectElement).disabled).toBe(true);
    expect(container?.querySelector("[role='alert']")).toBeNull();
  });

  it("distinguishes a provider-list load failure from an empty eligible list", async () => {
    await renderScreen(async () => {
      throw new Error("Member request failed");
    });

    await waitForText("Eligible providers could not be loaded");
    expect(container?.textContent).toContain("Refresh and try again");
    expect(container?.textContent).toContain("this service will remain unassigned");
  });

  it("renders a non-retryable provider-not-approved state", async () => {
    await renderScreen(async () => {
      throw new Error("PROVIDER_NOT_APPROVED");
    });

    await waitForText("provider application is not approved");
    expect(container?.textContent).not.toContain("Retry");
  });

  it("auto-selects the single eligible individual provider", async () => {
    await renderScreen(async () => [
      { id: "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f", userId: "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f", fullName: "Dr Meera Rao", businessType: "individual_provider" as const },
    ]);
    await waitForText("Dr Meera Rao");
    const providerSelect = Array.from(container?.querySelectorAll("select") ?? []).find((select) =>
      Array.from(select.options).some((option) => option.textContent?.includes("Dr Meera Rao")),
    );
    expect(providerSelect).toBeInstanceOf(HTMLSelectElement);
    expect((providerSelect as HTMLSelectElement).value).toBe("1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f");
  });

  it("shows platform defaults and blocked-period review state", async () => {
    await renderScreen();
    await act(async () => button("Review").click());

    expect(container?.textContent).toContain("Minimum booking notice");
    expect(container?.textContent).toContain("60 minutes (platform default)");
    expect(container?.textContent).toContain("Maximum advance booking");
    expect(container?.textContent).toContain("60 days (platform default)");
    expect(container?.textContent).toContain("Blocked Periods");
    expect(container?.textContent).toContain("No blocked periods");
  });
});
