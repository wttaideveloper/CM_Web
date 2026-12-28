/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  enterpriseId: "enterprise-1",
  currentEnterprise: {
    id: "enterprise-1",
    name: "QA Enterprise",
    status: "active",
  },
  getProducts: vi.fn(),
  getServicesPage: vi.fn(),
}));

vi.mock("@ihp/auth", () => ({
  getEnterpriseSidebarRoleLabel: () => "Enterprise Owner",
  resolveEnterprisePortalRole: () => "owner",
  useAuth: () => ({ membership: null, roles: null }),
}));

vi.mock("@ihp/enterprise-runtime", () => ({
  useCurrentEnterprise: () => ({
    currentEnterprise: mocks.currentEnterprise,
    enterpriseId: mocks.enterpriseId,
    isLoadingEnterprise: false,
  }),
}));

vi.mock("@ihp/enterprises", () => ({
  normalizeEnterpriseStatus: () => "Active",
}));

vi.mock("@ihp/products", () => ({
  getProducts: mocks.getProducts,
}));

vi.mock("@ihp/services", () => ({
  getServicesPage: mocks.getServicesPage,
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

import EnterpriseDashboardScreen, {
  type EnterpriseDashboardRoutes,
} from "./EnterpriseDashboardScreen";

const routes: EnterpriseDashboardRoutes = {
  enterpriseHref: "/admin/enterprise",
  productsHref: "/admin/products",
  servicesHref: "/admin/services",
  createProductHref: "/admin/products/create",
  createServiceHref: "/admin/services/create",
  eventsHref: "/admin/events",
  trainingsHref: "/admin/trainings",
  integrationsHref: "/integrations",
  analyticsHref: "/admin/analytics",
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.getProducts.mockResolvedValue([]);
  mocks.getServicesPage.mockResolvedValue({
    items: [],
    pagination: {
      total: 3,
      page: 1,
      page_size: 1,
      total_pages: 3,
    },
  });
  container = window.document.createElement("div");
  window.document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("EnterpriseDashboardScreen", () => {
  it("uses the current enterprise's paginated total for the services count", async () => {
    await act(async () => {
      root?.render(<EnterpriseDashboardScreen routes={routes} />);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const serviceLabel = Array.from(
      container?.querySelectorAll("p") ?? [],
    ).find((paragraph) => paragraph.textContent === "My Services");

    expect(serviceLabel?.previousElementSibling?.textContent).toBe("3");
    expect(mocks.getServicesPage).toHaveBeenCalledWith({
      enterprise_id: "enterprise-1",
      page: 1,
      page_size: 1,
    });
  });
});
