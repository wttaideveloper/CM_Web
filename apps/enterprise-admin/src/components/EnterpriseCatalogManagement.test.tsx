// @vitest-environment jsdom

import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ tenantRole: "internal_user" }));
const nav = vi.hoisted(() => ({ params: new URLSearchParams("view=orders") }));
const captured = vi.hoisted(() => ({ readOnly: undefined as boolean | undefined }));

vi.mock("@ihp/auth", () => ({
  useAuth: () => ({ roles: { tenantRole: state.tenantRole } }),
  isInternalUserRole: (role: string | null | undefined) => role?.trim().toLowerCase() === "internal_user",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/products",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => nav.params,
}));

vi.mock("@ihp/enterprise-trainings", () => ({
  EnterpriseCatalogReviewsTab: () => null,
}));

vi.mock("@ihp/products", () => ({
  ProductOrdersScreen: (props: { readOnly?: boolean }) => {
    captured.readOnly = props.readOnly;
    return null;
  },
}));

import { EnterpriseCatalogManagement } from "./EnterpriseCatalogManagement";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  nav.params = new URLSearchParams("view=orders");
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function renderOrdersTab() {
  const props: ComponentProps<typeof EnterpriseCatalogManagement> = {
    module: "product",
    enterpriseId: "ent-1",
    children: createElement("div", null, "catalogue"),
  };
  act(() => {
    root.render(createElement(EnterpriseCatalogManagement, props));
  });
}

describe("EnterpriseCatalogManagement internal-user orders", () => {
  it("passes readOnly to the orders screen for staff/provider accounts", () => {
    state.tenantRole = "internal_user";
    renderOrdersTab();
    expect(captured.readOnly).toBe(true);
  });

  it("keeps fulfilment actions enabled for tenant owners", () => {
    state.tenantRole = "tenant_owner";
    renderOrdersTab();
    expect(captured.readOnly).toBe(false);
  });
});
