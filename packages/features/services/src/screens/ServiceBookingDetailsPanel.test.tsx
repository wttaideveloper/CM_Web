/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ServiceBookingDetail } from "../service-booking.models";
import { ServiceBookingDetailsPanel } from "./ServiceBookingDetailsPanel";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/services/bookings",
  useSearchParams: () => new URLSearchParams("booking_id=booking-1"),
}));

const queryOptions: Array<{ queryKey: readonly unknown[]; enabled?: boolean }> = [];
const mutation = { error: null as unknown, isPending: false, mutate: vi.fn() };
const invalidateQueries = vi.fn();
let mutationOptions: { onSettled?: (data: unknown, error: unknown, variables: { id: string } | undefined) => Promise<void> | void } | null = null;
let detail = {} as ServiceBookingDetail;
let meetingData: Record<string, unknown> | null = null;
let meetingError: unknown = null;
let meetingPending = false;

vi.mock("@tanstack/react-query", () => ({
  useMutation: vi.fn((options: typeof mutationOptions) => { mutationOptions = options; return mutation; }),
  useQueryClient: vi.fn(() => ({ invalidateQueries })),
  useQuery: vi.fn((options: { queryKey: readonly unknown[]; enabled?: boolean }) => {
    queryOptions.push(options);
    if (options.queryKey[0] === "enterprise-service-booking-history") {
      return { data: [], error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() };
    }
    if (options.queryKey[0] === "service-booking-meeting") {
      return { data: meetingData, error: meetingError, isError: Boolean(meetingError), isFetching: meetingPending, isPending: meetingPending, refetch: vi.fn() };
    }
    return { data: detail, error: null, isError: false, isFetching: false, isPending: false, refetch: vi.fn() };
  }),
}));

vi.mock("../service-booking.service", () => ({
  getServiceBookingDetail: vi.fn(),
  getServiceBookingHistory: vi.fn(),
  generateServiceBookingMeeting: vi.fn(),
  serviceBookingMeetingGenerationErrorMessage: vi.fn(() => "Meeting generation failed."),
  ServiceBookingApiError: class ServiceBookingApiError extends Error {},
}));

const reschedulingProps: Array<{ enabled?: boolean }> = [];
vi.mock("./ServiceBookingReschedulingPanel", () => ({
  ServiceBookingReschedulingPanel: (props: { enabled?: boolean }) => {
    reschedulingProps.push(props);
    return <section aria-label="rescheduling">Rescheduling</section>;
  },
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const makeDetail = (status: ServiceBookingDetail["status"]): ServiceBookingDetail => ({
  id: "booking-1",
  status,
  payment_status: status === "cancelled" ? "refunded" : "paid",
  service_id: "service-1",
  service_name: "Consultation",
  provider_id: "provider-1",
  provider_name: "Provider",
  enterprise_id: "enterprise-1",
  enterprise_name: "Enterprise",
  delivery_mode: "virtual",
  starts_at: "2026-12-04T09:00:00+05:30",
  ends_at: "2026-12-04T10:00:00+05:30",
  timezone: "Asia/Kolkata",
  participants: 1,
  amount: 100,
  currency: "INR",
  can_cancel: status === "confirmed",
  cancel_mode: status === "confirmed" ? "instant" : null,
  can_reschedule: status === "confirmed",
  can_join: false,
  can_check_in: false,
  customer: { user_id: "customer-1", name: "Customer", email: "customer@example.com", phone: null },
  created_at: "2026-12-01T08:00:00Z",
  duration_minutes: 60,
  venue: null,
  meeting: null,
  cancel_blocked_reason: null,
  join_blocked_reason: null,
  cancellation_policy_summary: "Configured policy",
  cancellation_policy: null,
  hold_expires_at: null,
  cancellation: status === "cancelled" ? { reason: "Customer request" } : {},
  payment_id: "payment-1",
  qr_payload: null,
  notes: null,
  allowed_statuses: status === "confirmed" ? ["in_progress", "cancelled"] : [],
  created_by_role: "customer",
  reference: "SB-BOOKING1",
  stage: status,
  source: "customer",
  refund_status: status === "cancelled" ? "refunded" : null,
  history: [{ action: "status_changed", from_status: null, to_status: status, actor_role: "customer", actor_name: "Customer", reason: status === "cancelled" ? "Customer request" : null, at: "2026-12-01T08:00:00Z" }],
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function renderPanel(enabled = true, autoScrollToDetails = false, variant: "enterprise" | "provider" = "enterprise") {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(<ServiceBookingDetailsPanel bookingId="booking-1" enabled={enabled} autoScrollToDetails={autoScrollToDetails} variant={variant} onClearSelection={vi.fn()} />));
}

beforeEach(() => {
  queryOptions.length = 0;
  reschedulingProps.length = 0;
  detail = makeDetail("confirmed");
  meetingData = null;
  meetingError = null;
  meetingPending = false;
  mutation.error = null;
  mutation.isPending = false;
  mutation.mutate.mockReset();
  invalidateQueries.mockReset();
  mutationOptions = null;
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

describe("ServiceBookingDetailsPanel", () => {
  it("renders confirmed details, payment/refund separation, history and rescheduling", () => {
    renderPanel();
    expect(container?.textContent).toContain("Confirmed");
    expect(container?.textContent).toContain("Payment status");
    expect(container?.textContent).toContain("Payment ID");
    expect(container?.textContent).toContain("Booking History");
    expect(container?.querySelector('[aria-label="rescheduling"]')).not.toBeNull();
    expect(reschedulingProps.at(-1)?.enabled).toBe(true);
    expect(container?.querySelector('a[href="/admin/services/service-1"]')?.textContent).toBe("View Service Details");
    expect(container?.querySelector('a[href*="booking_id=booking-1"]')).toBeNull();
  });

  it("loads and presents booking-specific generated meeting details", () => {
    meetingData = {
      booking_id: "booking-1",
      virtual: true,
      status: "created",
      link_source: "generated",
      meeting_link: "https://meet.example.test/booking-1",
      provider: "google_meet",
      provider_label: "Google Meet",
      passcode: null,
      dial_in: { phone: "+1 555 0100" },
      instructions: "Join five minutes early.",
      auto_generate: true,
      shared_with_slot: false,
      connection_status: "connected",
      last_error: null,
      attempts: 1,
      needs_attention: false,
      generated_at: "2026-12-03T07:41:34.578Z",
      manual_fallback: null,
    };
    renderPanel();
    expect(container?.textContent).toContain("Meeting ready");
    expect(container?.textContent).toContain("Google Meet");
    expect(container?.textContent).toContain("https://meet.example.test/booking-1");
    expect(container?.textContent).toContain("Join five minutes early.");
    expect(container?.textContent).toContain("phone");
    expect(queryOptions.find((options) => options.queryKey[0] === "service-booking-meeting")?.enabled).toBe(true);
  });

  it("keeps booking details usable while meeting loading fails or is pending", () => {
    meetingPending = true;
    renderPanel();
    expect(container?.textContent).toContain("Loading booking-specific meeting details");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    meetingPending = false;
    meetingError = new (class extends Error {})("network");
    renderPanel();
    expect(container?.textContent).toContain("Booking-specific meeting details could not be loaded");
    expect(container?.textContent).toContain("Confirmed");
  });

  it("renders backend meeting states and nullable meeting fields without inventing actions", () => {
    detail = makeDetail("confirmed");
    detail.meeting = {
      provider: "Google Meet",
      joins_at: "2026-12-04T08:45:00+05:30",
      status: "ready",
      link_source: "generated",
      available: true,
      url: "https://meet.example.test/booking-1",
      passcode: null,
      instructions: null,
      last_error: null,
      attempts: 1,
      needs_attention: false,
      dial_in: null,
    };
    renderPanel();
    expect(container?.textContent).toContain("Meeting ready");
    expect(container?.textContent).toContain("Google Meet");
    expect(container?.textContent).toContain("generated");
    expect(container?.textContent).not.toContain("Retry generation");
    expect(container?.textContent).not.toContain("Generate meeting");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    detail = makeDetail("confirmed");
    detail.meeting = { provider: null, status: "none", link_source: "none", available: false, url: null, needs_attention: false };
    renderPanel();
    expect(container?.textContent).toContain("Provider connection required");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    detail = makeDetail("confirmed");
    detail.meeting = { provider: "Zoom", status: "failed", link_source: "generated", needs_attention: true, last_error: "Provider authorization expired" };
    renderPanel();
    expect(container?.textContent).toContain("Meeting generation failed");
    expect(container?.textContent).toContain("Provider authorization expired");
  });

  it("shows Enterprise Admin generation actions but keeps Provider details read-only", () => {
    detail.meeting = { provider: null, status: "none", link_source: "none", needs_attention: false };
    renderPanel();
    expect(container?.textContent).toContain("Generate meeting");
    const generateButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent?.includes("Generate meeting"));
    act(() => generateButton?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(mutation.mutate).toHaveBeenCalledTimes(1);

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    mutation.mutate.mockReset();

    detail.meeting = { provider: null, status: "none", link_source: "none", needs_attention: false };
    renderPanel(true, false, "provider");
    expect(container?.textContent).not.toContain("Generate meeting");
    expect(container?.textContent).not.toContain("Retry generation");
    expect(mutation.mutate).not.toHaveBeenCalled();
  });

  it("exposes Retry generation only for failed manual-fallback state", () => {
    detail.meeting = { provider: "Google Meet", status: "failed", link_source: "none", needs_attention: true, manual_fallback: "https://fallback.example.test" };
    renderPanel();
    expect(container?.textContent).toContain("Retry generation");
    expect(container?.textContent).toContain("https://fallback.example.test");
    expect(container?.textContent).toContain("Refresh meeting status");
  });

  it("disables generation while the explicit mutation is pending", () => {
    mutation.isPending = true;
    detail.meeting = { provider: null, status: "none", link_source: "none", needs_attention: false };
    renderPanel();
    const generateButton = Array.from(container?.querySelectorAll("button") ?? []).find((button) => button.textContent?.includes("Generating meeting"));
    expect(generateButton?.hasAttribute("disabled")).toBe(true);
  });

  it("refreshes booking and meeting queries after generation settles", async () => {
    detail.meeting = { provider: null, status: "none", link_source: "none", needs_attention: false };
    renderPanel();
    await act(async () => { await mutationOptions?.onSettled?.(null, new Error("provider unavailable"), { id: "booking-1" }); });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["enterprise-service-booking-detail", "booking-1"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["service-booking-meeting", "booking-1"] });
  });

  it("scrolls to the loaded detail panel and honors the reduced-motion preference", () => {
    const scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoView as unknown as typeof HTMLElement.prototype.scrollIntoView;
    window.matchMedia = vi.fn(() => ({ matches: true, media: "(prefers-reduced-motion: reduce)", onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() })) as unknown as typeof window.matchMedia;
    window.requestAnimationFrame = ((callback: FrameRequestCallback) => { callback(0); return 1; }) as typeof window.requestAnimationFrame;

    renderPanel(true, true);

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
  });

  it("renders cancelled and expired states with nullable fields safely", () => {
    detail = makeDetail("cancelled");
    detail.customer = { user_id: null, name: null, email: null, phone: null };
    detail.currency = null;
    detail.payment_id = null;
    detail.refund_status = "refunded";
    detail.cancellation = {
      reason: "reason is given",
      cancelled_at: "2026-12-01T13:58:25.243584+05:30",
      cancelled_by_role: "admin",
      cancelled_by: "merchant",
      refund_amount: 0,
      refund_status: null,
      requested_at: null,
    };
    renderPanel();
    expect(container?.textContent).toContain("Cancelled");
    expect(container?.textContent).toContain("Refunded");
    expect(container?.textContent).toContain("Cancellation details");
    expect(container?.textContent).toContain("Enterprise Admin · merchant");
    expect(container?.textContent).toContain("reason is given");
    expect(container?.textContent).toContain("₹0.00");
    expect(container?.textContent).toContain("Not applicable");
    expect(container?.textContent).toContain("No linked customer account");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    detail = makeDetail("expired");
    renderPanel();
    expect(container?.textContent).toContain("Expired");
  });

  it("renders processing and failed refund states separately from payment status", () => {
    detail = makeDetail("confirmed");
    detail.refund_status = "processing";
    renderPanel();
    expect(container?.textContent).toContain("Refund status");
    expect(container?.textContent).toContain("Processing");

    if (root) act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    detail = makeDetail("cancelled");
    detail.refund_status = "failed";
    renderPanel();
    expect(container?.textContent).toContain("Failed");
    expect(container?.textContent).toContain("Payment status");
  });

  it("passes inactive-tab state to rescheduling and disables its queries", () => {
    renderPanel(false);
    expect(reschedulingProps.at(-1)?.enabled).toBe(false);
    expect(queryOptions.find((options) => options.queryKey[0] === "enterprise-service-booking-detail")?.enabled).toBe(false);
    expect(queryOptions.find((options) => options.queryKey[0] === "enterprise-service-booking-history")?.enabled).toBe(false);
  });
});
