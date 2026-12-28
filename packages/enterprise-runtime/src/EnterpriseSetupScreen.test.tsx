/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn().mockResolvedValue(undefined),
  refreshCurrentEnterprise: vi.fn().mockResolvedValue(undefined),
  setupEnterprise: vi.fn().mockResolvedValue({ created: true, enterprise: { id: "enterprise-1" } }),
  errorKey: vi.fn(() => "generic"),
  currencies: [{ code: "USD", name: "US Dollar" }] as readonly { code: string; name: string }[],
  currencyQueryError: false,
  refetchCurrencies: vi.fn().mockResolvedValue(undefined),
  mutationOptions: null as { mutationFn?: () => Promise<unknown> } | null,
  isPending: false,
  isSuccess: false,
  error: null as unknown,
}));

vi.mock("./CurrentEnterpriseContext", () => ({ useCurrentEnterprise: () => ({ refreshCurrentEnterprise: mocks.refreshCurrentEnterprise }) }));
vi.mock("./enterprise-onboarding.service", () => ({
  enterpriseOnboardingSetupErrorKey: mocks.errorKey,
  getEnterpriseSetupCurrencies: vi.fn(),
  setupEnterprise: mocks.setupEnterprise,
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: mocks.currencies, isPending: false, isError: mocks.currencyQueryError, isFetching: false, refetch: mocks.refetchCurrencies }),
  useMutation: (options: typeof mocks.mutationOptions) => {
    mocks.mutationOptions = options;
    return { mutateAsync: mocks.mutateAsync, isPending: mocks.isPending, isSuccess: mocks.isSuccess, error: mocks.error };
  },
}));

import EnterpriseSetupScreen from "./EnterpriseSetupScreen";

(globalThis as Record<string, unknown>).React = React;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const copy = {
  title: "Set up your Enterprise", description: "Confirm details.", prefillDescription: "Review details.", shortName: "Short name", legalName: "Legal name", email: "Email", currency: "Currency", optional: "optional",
  currencyLoading: "Loading currencies", currencyLoadFailed: "Currency list failed", currencyFallback: "Continue without currency", currencyRetry: "Retry currencies",
  submit: "Create", submitting: "Creating", retry: "Retry", completed: "Completed", completedRetry: "Completed but unavailable",
  errors: { emailUsed: "Email used", invalid: "Invalid", unauthorized: "Unauthorized", unavailable: "Unavailable", generic: "Generic", ownerRequired: "Owner required", tenantNotActive: "Tenant inactive", multipleEnterprises: "Multiple enterprises", enterpriseDeactivated: "Enterprise deactivated", invalidCurrency: "Invalid currency" },
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.isPending = false;
  mocks.isSuccess = false;
  mocks.error = null;
  mocks.mutationOptions = null;
  mocks.currencyQueryError = false;
  mocks.currencies = [{ code: "USD", name: "US Dollar" }];
  mocks.errorKey.mockReturnValue("generic");
  mocks.mutateAsync.mockClear();
  mocks.setupEnterprise.mockClear();
  mocks.refreshCurrentEnterprise.mockClear();
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("EnterpriseSetupScreen", () => {
  it("prefills the owner form and submits only the setup contract fields", async () => {
    await act(async () => root?.render(<EnterpriseSetupScreen prefill={{ business_short_name: "Prefilled Shop", business_legal_name: "Prefilled Legal", business_email: "owner@example.test", primary_contact_name: null }} copy={copy} />));
    const inputs = container?.querySelectorAll("input") ?? [];
    expect((inputs[0] as HTMLInputElement).value).toBe("Prefilled Shop");
    expect((inputs[1] as HTMLInputElement).value).toBe("Prefilled Legal");
    expect((inputs[2] as HTMLInputElement).value).toBe("owner@example.test");

    const form = container?.querySelector("form");
    await act(async () => form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
    expect(mocks.mutationOptions?.mutationFn).toBeTypeOf("function");
  });

  it("does not submit while generation is pending", async () => {
    mocks.isPending = true;
    await act(async () => root?.render(<EnterpriseSetupScreen prefill={null} copy={copy} />));
    const submit = container?.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    const form = container?.querySelector("form");
    await act(async () => form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("offers only active currency choices and includes the selected supported code", async () => {
    await act(async () => root?.render(<EnterpriseSetupScreen prefill={null} copy={copy} />));
    const currencySelect = container?.querySelector("select");
    expect(currencySelect?.querySelectorAll("option")).toHaveLength(2);
    expect(currencySelect?.querySelector('option[value="USD"]')?.textContent).toBe("USD — US Dollar");
    await act(async () => {
      if (currencySelect) {
        currencySelect.value = "USD";
        currencySelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    await act(async () => { await mocks.mutationOptions?.mutationFn?.(); });
    expect(mocks.setupEnterprise).toHaveBeenCalledWith(expect.objectContaining({ base_currency: "USD" }));
  });

  it("renders a structured backend setup error without clearing form input", async () => {
    mocks.isSuccess = false;
    mocks.error = { status: 403, code: "TENANT_NOT_ACTIVE" };
    mocks.errorKey.mockReturnValue("tenantNotActive");
    await act(async () => root?.render(<EnterpriseSetupScreen prefill={{ business_short_name: "Keep me", business_legal_name: "Legal", business_email: "owner@example.test", primary_contact_name: null }} copy={copy} />));
    expect(container?.textContent).toContain("Tenant inactive");
    expect((container?.querySelector("input") as HTMLInputElement).value).toBe("Keep me");
  });

  it("offers a retry and allows setup without a base currency when loading choices fails", async () => {
    mocks.currencyQueryError = true;
    await act(async () => root?.render(<EnterpriseSetupScreen prefill={null} copy={copy} />));
    expect(container?.textContent).toContain("Continue without currency");
    expect(container?.querySelector('button[type="button"]')?.textContent).toBe("Retry currencies");
  });
});
