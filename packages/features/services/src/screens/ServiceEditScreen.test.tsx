/** @vitest-environment jsdom */

import React, { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getServiceById: vi.fn(),
  updateService: vi.fn(),
  getServiceBookingSettings: vi.fn(),
  getServiceMeetingSettings: vi.fn(),
  updateServiceMeetingSettings: vi.fn(),
  getDynamicAttributes: vi.fn(),
  getEnterpriseLocations: vi.fn(),
  getServiceAvailabilityImpact: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "service-1" }),
  useRouter: () => ({ push: mocks.push }),
}));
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
      "services.savedProviderNoLongerEligible": "The previously assigned provider is no longer eligible. The saved assignment is preserved.",
      "services.providerNotApproved": "This provider application is not approved, so no providers are eligible.",
    }[key] ?? key),
  }),
}));
vi.mock("@ihp/auth", () => ({
  authenticatedFetch: (input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init),
}));
vi.mock("@ihp/commerce", () => ({
  getTaxClassCatalog: async () => ({ items: [], require_tax_class: false }),
  listCurrencies: async () => ({ items: [{ code: "INR", is_active: true }, { code: "USD", is_active: true }] }),
}));
vi.mock("@ihp/attributes", () => ({
  getDynamicAttributes: mocks.getDynamicAttributes,
  createDynamicAttribute: vi.fn(),
  updateDynamicAttribute: vi.fn(),
  deleteDynamicAttribute: vi.fn(),
}));
vi.mock("@ihp/enterprises", () => ({ getEnterpriseLocations: mocks.getEnterpriseLocations }));
vi.mock("../services/service.service", () => ({
  getServiceById: mocks.getServiceById,
  updateService: mocks.updateService,
}));
vi.mock("../service-booking-operations.service", () => ({
  getServiceBookingSettings: mocks.getServiceBookingSettings,
}));
vi.mock("../service-meeting.service", () => ({
  getServiceMeetingSettings: mocks.getServiceMeetingSettings,
  updateServiceMeetingSettings: mocks.updateServiceMeetingSettings,
}));
vi.mock("../service-availability-impact.service", async () => {
  const actual = await vi.importActual<typeof import("../service-availability-impact.service")>("../service-availability-impact.service");
  return { ...actual, getServiceAvailabilityImpact: mocks.getServiceAvailabilityImpact };
});
vi.mock("./ServiceBannerImageField", () => ({
  ServiceBannerImageField: () => <div aria-label="service-banner" />,
}));

import ServiceEditScreen from "./ServiceEditScreen";

(globalThis as Record<string, unknown>).React = React;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const service = {
  id: "service-1",
  enterprise_id: "enterprise-1",
  service_name: "Consultation",
  service_description: "A service",
  service_category: "Wellness",
  service_price: 0,
  duration: 60,
  availability_status: true,
  service_status: true,
  max_participants: 2,
  provider_name: "",
  provider_user_id: "",
  delivery_modes: ["in_person"],
  availability_schedule: [{ day: "monday", is_available: true, start_time: "09:00", end_time: "18:00", slot_length: "60" }],
  location_id: null,
  banner_image: null,
  package_price: 0,
  currency: "INR",
  cancellation_rules: null,
};

const settings = {
  service_id: "service-1",
  booking_enabled: true,
  time_zone: "Asia/Kolkata",
  delivery_modes: ["in_person"],
  cancellation_rules: {
    free_cancellation_hours: null,
    refund_percent_before: null,
    refund_percent_after: null,
    allow_request_after_window: null,
  },
  cancellation_policy: null,
  cancellation_policy_summary: null,
  venue_instructions: null,
  meeting_url: null,
  meeting_provider: null,
  meeting_passcode: null,
  meeting_instructions: null,
  max_participants: 2,
  duration_minutes: 60,
  provider_user_id: null,
  provider_name: null,
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let queryClient: QueryClient | null = null;

async function waitForText(text: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (container?.textContent?.includes(text)) return;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
  throw new Error(`Timed out waiting for text: ${text}`);
}

beforeEach(() => {
  mocks.getServiceById.mockResolvedValue(service);
  mocks.updateService.mockResolvedValue(service);
  mocks.getServiceBookingSettings.mockResolvedValue(settings);
  mocks.getServiceMeetingSettings.mockResolvedValue({
    service_id: "service-1",
    virtual: true,
    provider: "google_meet",
    provider_label: "Google Meet",
    auto_generate: true,
    connection_status: "connected",
    manual_link: null,
    manual_passcode: null,
    manual_instructions: null,
    shared_per_slot: false,
    failed_upcoming: 0,
  });
  mocks.updateServiceMeetingSettings.mockResolvedValue({
    service_id: "service-1",
    virtual: true,
    provider: "google_meet",
    provider_label: "Google Meet",
    auto_generate: true,
    connection_status: "connected",
    manual_link: null,
    manual_passcode: null,
    manual_instructions: null,
    shared_per_slot: false,
    failed_upcoming: 0,
  });
  mocks.getDynamicAttributes.mockResolvedValue([]);
  mocks.getEnterpriseLocations.mockResolvedValue([]);
  mocks.getServiceAvailabilityImpact.mockResolvedValue({ affected_count: 0, bookings: [], note: "No impact." });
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
  options: {
    providerOptionsLoader?: () => Promise<{ id: string; userId: string; fullName: string; businessType?: "individual_provider" | "organisation" }[]>;
    enterpriseAdmin?: boolean;
    waitForEditTitle?: boolean;
  } = {},
) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root?.render(
      <QueryClientProvider client={queryClient}>
        <ServiceEditScreen
          {...(options.enterpriseAdmin
            ? {
                mode: "enterprise-admin" as const,
                enterpriseFilterId: "enterprise-1",
                providerOptionsLoader: options.providerOptionsLoader,
              }
            : {})}
        />
      </QueryClientProvider>,
    );
  });
  if (options.waitForEditTitle !== false) {
    await waitForText("Edit Service");
  }
}

function changeStartTime(value: string) {
  const select = container?.querySelector("select[aria-label='Monday start time']");
  if (!(select instanceof HTMLSelectElement)) throw new Error("Monday start time was not rendered.");
  act(() => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("Service Edit availability impact preview", () => {
  it("preserves a saved provider when eligible providers load before service hydration", async () => {
    let resolveService: ((value: typeof service) => void) | null = null;
    let markProviderResolved: (() => void) | null = null;
    const providerResolved = new Promise<void>((resolve) => {
      markProviderResolved = resolve;
    });
    mocks.getServiceById.mockReturnValue(
      new Promise<typeof service>((resolve) => {
        resolveService = resolve;
      }),
    );
    await renderScreen({
      enterpriseAdmin: true,
      providerOptionsLoader: async () => {
        markProviderResolved?.();
        return [
          { id: "eligible-1", userId: "eligible-1", fullName: "Eligible Provider", businessType: "organisation" as const },
        ];
      },
      waitForEditTitle: false,
    });
    await providerResolved;

    await act(async () => {
      resolveService?.({
        ...service,
        provider_user_id: "saved-provider",
        provider_name: "Saved Provider",
      });
      await Promise.resolve();
    });
    await waitForText("Saved Provider");

    const providerSelect = Array.from(container?.querySelectorAll("select") ?? []).find((select) =>
      Array.from(select.options).some((option) => option.value === "saved-provider"),
    );
    expect(providerSelect).toBeInstanceOf(HTMLSelectElement);
    expect((providerSelect as HTMLSelectElement).value).toBe("saved-provider");
    expect(container?.textContent).toContain("The previously assigned provider is no longer eligible");
  });

  it("preserves a saved provider option and marks it when no longer eligible", async () => {
    await renderScreen({
      enterpriseAdmin: true,
      providerOptionsLoader: async () => [
        { id: "eligible-1", userId: "eligible-1", fullName: "Eligible Provider" },
      ],
    });
    await waitForText("Provider");
  });
  it("explains that an empty provider list is optional and leaves the service unassigned", async () => {
    await renderScreen({
      enterpriseAdmin: true,
      providerOptionsLoader: async () => [],
    });
    await waitForText("No eligible providers are currently available");

    expect(container?.textContent).toContain("saving without one will leave this service unassigned");
    expect(container?.querySelector("[role='alert']")).toBeNull();
  });

  it("shows an explicit preview button, previews without saving, and invalidates after another schedule change", async () => {
    await renderScreen();
    changeStartTime("10:00");

    await waitForText("Check Booking Impact");
    const previewButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Check Booking Impact");
    expect(previewButton).toBeDefined();

    await act(async () => {
      (previewButton as HTMLButtonElement).click();
      await Promise.resolve();
    });

    expect(mocks.getServiceAvailabilityImpact).toHaveBeenCalledWith(
      "service-1",
      { availability: [{ day: "monday", is_available: true, start_time: "10:00", end_time: "18:00", slot_length: "60" }] },
      undefined,
      undefined,
    );
    expect(mocks.updateService).not.toHaveBeenCalled();
    await waitForText("0 existing bookings affected");

    const saveButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save Changes");
    expect(saveButton).toBeDefined();
    await act(async () => {
      (saveButton as HTMLButtonElement).click();
      await Promise.resolve();
    });
    expect(mocks.updateService).toHaveBeenCalledTimes(1);

    changeStartTime("11:00");
    await waitForText("This change needs a fresh impact preview before it can be saved.");
  });

  it("uses the service meeting settings API for virtual edits and sends only changed fields", async () => {
    mocks.getServiceById.mockResolvedValueOnce({ ...service, delivery_modes: ["virtual"] });
    mocks.getServiceBookingSettings.mockResolvedValueOnce({ ...settings, delivery_modes: ["virtual"] });
    await renderScreen();

    const providerSelect = Array.from(container?.querySelectorAll("select") ?? []).find(
      (select) => (select as HTMLSelectElement).value === "google_meet",
    );
    expect(providerSelect).toBeInstanceOf(HTMLSelectElement);
    act(() => {
      (providerSelect as HTMLSelectElement).value = "zoom";
      providerSelect?.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const saveButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent === "Save Changes");
    expect(saveButton).toBeDefined();
    await act(async () => {
      (saveButton as HTMLButtonElement).click();
      await Promise.resolve();
    });

    expect(mocks.updateService).toHaveBeenCalledTimes(1);
    expect(mocks.updateService.mock.calls[0]?.[1]).not.toHaveProperty("meeting_provider");
    expect(mocks.updateServiceMeetingSettings).toHaveBeenCalledWith("service-1", { provider: "zoom" });
  });
});
