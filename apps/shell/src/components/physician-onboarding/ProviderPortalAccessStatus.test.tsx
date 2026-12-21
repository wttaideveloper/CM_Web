/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PhysicianApplication } from "@ihp/physician-onboarding/types";

vi.mock("@ihp/auth", () => ({
  getEnterpriseAdminAppOrigin: () => "https://enterprise.example.test",
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { ProviderPortalAccessStatus } from "./ProviderPortalAccessStatus";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function createApplication(
  portalAccess: PhysicianApplication["portal_access"],
): PhysicianApplication {
  return {
    id: "application-1",
    status: "approved",
    portal_access: portalAccess,
    can_edit: false,
    can_submit: false,
    missing: [],
    documents: [],
    history: [],
    created_at: "2026-12-20T00:00:00Z",
    updated_at: "2026-12-20T00:00:00Z",
  };
}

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

describe("ProviderPortalAccessStatus", () => {
  it("explains pending access without suggesting that it is active", async () => {
    await act(async () =>
      root?.render(
        <ProviderPortalAccessStatus
          application={createApplication("pending")}
        />,
      ),
    );

    expect(container?.textContent).toContain("portalAccess.states.pending");
    expect(container?.textContent).toContain("portalAccess.applicant.pending");
    expect(container?.querySelector("a")).toBeNull();
  });

  it("links to service setup only after access is active", async () => {
    await act(async () =>
      root?.render(
        <ProviderPortalAccessStatus
          application={createApplication("active")}
        />,
      ),
    );

    expect(container?.querySelector("a")?.getAttribute("href")).toBe(
      "https://enterprise.example.test/admin/services/create",
    );
    expect(container?.textContent).toContain(
      "portalAccess.openEnterpriseAdmin",
    );
  });

  it("does not render portal provisioning data before approval", async () => {
    await act(async () =>
      root?.render(
        <ProviderPortalAccessStatus
          application={{
            ...createApplication("active"),
            status: "submitted",
          }}
        />,
      ),
    );

    expect(container?.textContent).toBe("");
  });
});
