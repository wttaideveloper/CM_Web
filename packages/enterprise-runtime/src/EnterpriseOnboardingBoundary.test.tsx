/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  membership: { tenantRole: "tenant_owner" },
  currentEnterprise: null as { id: string; business_legal_name?: string } | null,
  enterpriseId: null as string | null,
  enterpriseSetupState: null as { state: string; setup_allowed: boolean } | null,
  enterpriseResolutionError: null as unknown,
  isLoadingEnterprise: false,
  enterpriseError: null as string | null,
  refreshCurrentEnterprise: vi.fn(),
}));

vi.mock("@ihp/auth", () => ({
  resolveEnterprisePortalRole: (role: string | null) => role === "tenant_owner" ? "owner" : "staff",
  useAuth: () => ({ membership: mocks.membership }),
}));
vi.mock("./CurrentEnterpriseContext", () => ({
  useCurrentEnterprise: () => ({
    currentEnterprise: mocks.currentEnterprise,
    enterpriseId: mocks.enterpriseId,
    enterpriseSetupState: mocks.enterpriseSetupState,
    enterpriseResolutionError: mocks.enterpriseResolutionError,
    isLoadingEnterprise: mocks.isLoadingEnterprise,
    enterpriseError: mocks.enterpriseError,
    refreshCurrentEnterprise: mocks.refreshCurrentEnterprise,
  }),
}));
vi.mock("./EnterpriseSetupScreen", () => ({ default: () => <div>setup form</div> }));

import { EnterpriseOnboardingBoundary } from "./EnterpriseOnboardingBoundary";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const copy = {
  title: "Setup", description: "Description", prefillDescription: "Prefill", shortName: "Short", legalName: "Legal", email: "Email", currency: "Currency", optional: "optional",
  currencyLoading: "Loading currencies", currencyLoadFailed: "Currency load failed", currencyFallback: "Continue without currency", currencyRetry: "Retry currencies",
  submit: "Create", submitting: "Creating", retry: "Retry", completed: "Done", completedRetry: "Retry", loadingTitle: "Loading", loadingDescription: "Loading", unavailableTitle: "Unavailable", noEnterprise: "None", ownerRequired: "Owner", tenantInactive: "Inactive", multiple: "Multiple", deactivated: "Deactivated",
  errors: { emailUsed: "Email", invalid: "Invalid", unauthorized: "Unauthorized", unavailable: "Unavailable", generic: "Generic", ownerRequired: "Owner", tenantNotActive: "Inactive", multipleEnterprises: "Multiple", enterpriseDeactivated: "Deactivated", invalidCurrency: "Currency" },
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  mocks.currentEnterprise = null;
  mocks.enterpriseId = null;
  mocks.enterpriseSetupState = null;
  mocks.isLoadingEnterprise = false;
});

async function renderBoundary() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root?.render(<EnterpriseOnboardingBoundary copy={copy}>{() => <div>enterprise query content</div>}</EnterpriseOnboardingBoundary>));
}

describe("EnterpriseOnboardingBoundary", () => {
  it("does not mount Enterprise-dependent content before setup is complete", async () => {
    mocks.enterpriseSetupState = { state: "setup_required", setup_allowed: true };
    await renderBoundary();
    expect(container?.textContent).toContain("setup form");
    expect(container?.textContent).not.toContain("enterprise query content");
  });

  it("restores the protected content when the current Enterprise becomes ready", async () => {
    mocks.currentEnterprise = { id: "enterprise-1", business_legal_name: "Ready Enterprise" };
    mocks.enterpriseId = "enterprise-1";
    mocks.enterpriseSetupState = { state: "ready", setup_allowed: false };
    await renderBoundary();
    expect(container?.textContent).toContain("enterprise query content");
  });
});
