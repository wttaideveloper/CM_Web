/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQuery } from "@tanstack/react-query";

import ProviderMyServicesScreen from "./ProviderMyServicesScreen";

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => <a {...props}>{children}</a>,
}));
vi.mock("@ihp/shared", () => ({
  formatCurrency: (value: number, currency?: string) => `${currency ?? "USD"} ${value}`,
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const assignedService = {
  id: "service-1",
  enterprise_id: "enterprise-1",
  service_name: "Yoga Class",
  service_description: "",
  service_category: "Wellness",
  service_price: 50,
  currency: "USD",
  duration: 60,
  availability_status: true,
  service_status: true,
  provider_user_id: "provider-1",
  delivery_format: "In person",
  availability_schedule: [{ day: "Monday", is_available: true, start_time: "09:00", end_time: "10:00" }],
  banner_image: null,
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function renderScreen(loader?: () => Promise<never>, data?: unknown) {
  vi.mocked(useQuery).mockReturnValue({
    data,
    error: null,
    isFetching: false,
    isPending: false,
    refetch: vi.fn(),
  } as never);

  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root?.render(
      <ProviderMyServicesScreen
        providerUserId="provider-1"
        enterpriseId="enterprise-1"
        assignedServicesLoader={loader}
      />,
    );
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("ProviderMyServicesScreen", () => {
  it("does not query or display enterprise-wide data without a provider loader", () => {
    renderScreen();

    expect(container?.textContent).toContain("Assigned Services are not available yet");
    expect(container?.textContent).not.toContain("Yoga Class");
    expect(vi.mocked(useQuery).mock.calls[0]?.[0]).toMatchObject({ enabled: false });
  });

  it("renders the empty state for an authorized provider-scoped response", () => {
    renderScreen(vi.fn(async () => { throw new Error("not called"); }), {
      items: [],
      pagination: { total: 0, page: 1, page_size: 20, total_pages: 0 },
    });

    expect(container?.textContent).toContain("No Services assigned");
  });

  it("renders fields from the backend-scoped assignment response without browser-side authorization filtering", () => {
    renderScreen(vi.fn(async () => { throw new Error("not called"); }), {
      items: [assignedService],
      pagination: { total: 1, page: 1, page_size: 20, total_pages: 1 },
    });

    expect(container?.textContent).toContain("Yoga Class");
    expect(container?.textContent).toContain("USD 50");
    expect(container?.textContent).toContain("In person");
    expect(container?.textContent).toContain("Mon · 09:00-10:00");
    expect(container?.textContent).toContain("YC");
    expect(container?.querySelector("a")).toBeNull();
    expect(container?.querySelector("dl")).toBeNull();

    vi.mocked(useQuery).mockReturnValue({
      data: {
        items: [{ ...assignedService, provider_user_id: "other-provider" }],
        pagination: { total: 1, page: 1, page_size: 20, total_pages: 1 },
      },
      error: null,
      isFetching: false,
      isPending: false,
      refetch: vi.fn(),
    } as never);

    act(() => {
      root?.render(
        <ProviderMyServicesScreen
          providerUserId="provider-1"
          enterpriseId="enterprise-1"
          assignedServicesLoader={vi.fn(async () => { throw new Error("not called"); })}
        />,
      );
    });
    act(() => {
      root?.render(
        <ProviderMyServicesScreen
          providerUserId="provider-1"
          enterpriseId="enterprise-1"
          assignedServicesLoader={vi.fn(async () => { throw new Error("not called"); })}
        />,
      );
    });
    expect(container?.textContent).toContain("Yoga Class");
    expect(container?.textContent).not.toContain("Assigned Services could not be verified");
  });
});
