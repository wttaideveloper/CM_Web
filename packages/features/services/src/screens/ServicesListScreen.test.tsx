/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQuery } from "@tanstack/react-query";

import ServicesListScreen from "./ServicesListScreen";

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));
vi.mock("@ihp/enterprises", () => ({ getEnterprises: vi.fn() }));
vi.mock("@ihp/shared", () => ({
  formatCurrency: (value: number, currency?: string) => `${currency ?? "USD"} ${value}`,
}));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
    <a {...props}>{children}</a>
  ),
}));
vi.mock("../services/service.service", () => ({ getServicesPage: vi.fn() }));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const serviceRows = [
  {
    id: "service-image",
    enterprise_id: "enterprise-1",
    service_name: "Very Long Service Name That Should Wrap Gracefully",
    service_description: "",
    service_category: "Wellness",
    service_price: 50,
    currency: "USD",
    duration: 60,
    availability_status: true,
    service_status: true,
    status: "active",
    rating: 4.8,
    reviews_count: 12,
    banner_image: "/api/v1/uploads/services/banner.png",
  },
  {
    id: "service-initials",
    enterprise_id: "enterprise-1",
    service_name: "Recovery Session",
    service_description: "",
    service_category: "Wellness",
    service_price: 25,
    currency: "USD",
    duration: 30,
    availability_status: true,
    service_status: false,
    status: "inactive",
    rating: null,
    banner_image: null,
  },
];

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  vi.mocked(useQuery).mockImplementation((options) => {
    const queryKey = Array.isArray(options.queryKey) ? options.queryKey : [];
    if (queryKey[1] === "enterprise-options") {
      return {
        data: [{ id: "enterprise-1", name: "Wellness Enterprise" }],
        error: null,
        isFetching: false,
        isPending: false,
        refetch: vi.fn(),
      } as never;
    }

    if (queryKey[1] === "booking-counts") {
      return {
        data: { "service-image": 0 },
        error: null,
        isFetching: false,
        isPending: false,
        refetch: vi.fn(),
      } as never;
    }

    return {
      data: {
        items: serviceRows,
        pagination: { page: 1, page_size: 20, total: 2, total_pages: 1 },
      },
      error: null,
      isFetching: false,
      isPending: false,
      refetch: vi.fn(),
    } as never;
  });
});

afterEach(() => {
  if (root) {
    act(() => root?.unmount());
  }
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
});

async function renderServicesList() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  await act(async () => {
    root?.render(<ServicesListScreen />);
  });
}

async function renderReadOnlyServicesList() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  await act(async () => {
    root?.render(
      <ServicesListScreen
        readOnly
        createHref="/admin/services/create"
        detailHrefBase="/admin/services"
        editHrefBase="/admin/services"
        bookingManagementHref="/admin/services/bookings"
      />,
    );
  });
}

describe("My Services row layout", () => {
  it("centers image and initials rows with consistent spacing and responsive overflow", async () => {
    await renderServicesList();

    const rows = Array.from(container?.querySelectorAll("tbody tr") ?? []);
    expect(rows).toHaveLength(2);

    for (const row of rows) {
      expect(row.className).toContain("align-middle");
      for (const cell of row.querySelectorAll("td")) {
        expect(cell.className).toContain("py-3");
        expect(cell.className).toContain("align-middle");
      }
    }

    const imageRow = rows[0];
    expect(imageRow.querySelector("img")?.className).toContain("h-16 w-16");
    expect(imageRow.querySelector("img")?.className).toContain("object-cover");
    expect(imageRow.querySelector(".line-clamp-2")?.className).toContain("break-words");
    expect(imageRow.querySelector(".line-clamp-2")?.textContent).toContain("Very Long Service Name");
    expect(imageRow.querySelector("p")?.textContent).toContain("4.8");
    expect(imageRow.textContent).toContain("Active");

    const initialsRow = rows[1];
    const initials = initialsRow.querySelector("td span");
    expect(initialsRow.querySelector("img")).toBeNull();
    expect(initials?.textContent).toBe("RS");
    expect(initials?.className).toContain("h-16 w-16");
    expect(initialsRow.querySelector("p")).toBeNull();
    expect(initialsRow.textContent).toContain("Inactive");

    const table = container?.querySelector("table");
    expect(table?.className).toContain("min-w-[900px]");
    expect(table?.parentElement?.className).toContain("overflow-x-auto");
  });

  it("keeps the provider listing read-only while preserving detail links", async () => {
    await renderReadOnlyServicesList();

    expect(container?.textContent).not.toContain("+ Add Service");
    expect(container?.textContent).not.toContain("Booking management");
    expect(container?.querySelector('a[href="/admin/services/service-image"]')).not.toBeNull();
    expect(container?.querySelector('a[href="/admin/services/service-image/edit"]')).toBeNull();
  });

  it("renders explicit zero booking totals and keeps missing totals unavailable", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(<ServicesListScreen serviceBookingsCountLoader={async () => ({ "service-image": 0 })} />);
    });

    const rows = Array.from(container?.querySelectorAll("tbody tr") ?? []);
    expect(rows[0]?.textContent).toContain("0");
    expect(rows[1]?.textContent).toContain("—");
  });
});
