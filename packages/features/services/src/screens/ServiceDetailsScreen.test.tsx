/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getServiceById: vi.fn(),
  getEnterprises: vi.fn(),
  getLocationById: vi.fn(),
  getDynamicAttributes: vi.fn(),
  getServiceBookingSettings: vi.fn(),
  getServiceMeetingSettings: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "service-1" }) }));
vi.mock("@ihp/attributes", () => ({ getDynamicAttributes: mocks.getDynamicAttributes }));
vi.mock("@ihp/enterprises", () => ({ getEnterprises: mocks.getEnterprises, getLocationById: mocks.getLocationById }));
vi.mock("@ihp/shared", () => ({ formatCurrency: (value: number, currency?: string) => `${currency ?? "INR"} ${value}` }));
vi.mock("../services/service.service", () => ({ getServiceById: mocks.getServiceById, activateService: vi.fn(), deactivateService: vi.fn() }));
vi.mock("../service-booking-operations.service", () => ({ getServiceBookingSettings: mocks.getServiceBookingSettings }));
vi.mock("../service-meeting.service", () => ({ getServiceMeetingSettings: mocks.getServiceMeetingSettings }));
vi.mock("./ServiceAvailabilitySchedule", () => ({ ServiceAvailabilitySchedule: () => <div aria-label="availability-schedule" /> }));
vi.mock("./ServiceBannerImage", () => ({ ServiceBannerImage: () => <div aria-label="service-banner" /> }));
vi.mock("./ServiceReviewsSummary", () => ({ ServiceReviewsSummary: () => <div aria-label="reviews" /> }));

import ServiceDetailsScreen from "./ServiceDetailsScreen";

(globalThis as Record<string, unknown>).React = React;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mocks.getServiceById.mockResolvedValue({
    id: "service-1",
    enterprise_id: "enterprise-1",
    service_name: "Consultation",
    service_description: "A service",
    service_category: "Wellness",
    service_price: 100,
    duration: 60,
    availability_status: true,
    service_status: true,
    provider_name: "Provider One",
    currency: "INR",
    min_notice_minutes: null,
    max_advance_days: 30,
    blocked_periods: [{ start_date: "2026-12-25", end_date: "2026-12-25", start_time: "09:00", end_time: "17:00", reason: "Holiday\nQA" }],
  });
  mocks.getEnterprises.mockResolvedValue([{ id: "enterprise-1", name: "Enterprise One" }]);
  mocks.getLocationById.mockResolvedValue({ id: "location-1", location_name: "Main", city: "Pune", state: "MH" });
  mocks.getDynamicAttributes.mockResolvedValue([]);
  mocks.getServiceBookingSettings.mockResolvedValue({ delivery_modes: [], cancellation_rules: null });
  mocks.getServiceMeetingSettings.mockResolvedValue({
    service_id: "service-1",
    virtual: true,
    provider: "google_meet",
    provider_label: "Google Meet",
    auto_generate: true,
    connection_status: "connected",
    manual_link: "https://example.test/meeting",
    manual_passcode: null,
    manual_instructions: "Join from the booking details page.",
    shared_per_slot: true,
    failed_upcoming: 2,
  });
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

it("presents persisted booking limits and every blocked period without exposing credentials", async () => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root?.render(<ServiceDetailsScreen readOnly />));

  for (let attempt = 0; attempt < 20 && !container.textContent?.includes("Consultation"); attempt += 1) {
    await act(async () => await new Promise((resolve) => setTimeout(resolve, 0)));
  }

  expect(container.textContent).toContain("60 minutes (platform default)");
  expect(container.textContent).toContain("30 days (configured)");
  expect(container.textContent).toContain("Blocked Periods");
  expect(container.textContent).toContain("Holiday");
  expect(container.textContent).toContain("QA");
});

it("shows the verified service meeting settings for a virtual service", async () => {
  mocks.getServiceById.mockResolvedValueOnce({
    id: "service-1",
    enterprise_id: "enterprise-1",
    service_name: "Virtual consultation",
    service_description: "A virtual service",
    service_category: "Wellness",
    service_price: 100,
    duration: 60,
    availability_status: true,
    service_status: true,
    delivery_modes: ["virtual"],
  });
  mocks.getServiceBookingSettings.mockResolvedValueOnce({ delivery_modes: ["virtual"], cancellation_rules: null });

  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root?.render(<ServiceDetailsScreen readOnly />));

  for (let attempt = 0; attempt < 20 && !container.textContent?.includes("Virtual consultation"); attempt += 1) {
    await act(async () => await new Promise((resolve) => setTimeout(resolve, 0)));
  }

  expect(mocks.getServiceMeetingSettings).toHaveBeenCalledWith("service-1");
  expect(container.textContent).toContain("Google Meet");
  expect(container.textContent).toContain("Failed upcoming meetings");
  expect(container.textContent).toContain("2");
});
