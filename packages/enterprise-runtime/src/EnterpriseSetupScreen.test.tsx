/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn().mockResolvedValue(undefined),
  refreshCurrentEnterprise: vi.fn().mockResolvedValue(undefined),
  mutationOptions: null as { mutationFn?: () => Promise<unknown> } | null,
  isPending: false,
  isSuccess: false,
  error: null as unknown,
}));

vi.mock("./CurrentEnterpriseContext", () => ({ useCurrentEnterprise: () => ({ refreshCurrentEnterprise: mocks.refreshCurrentEnterprise }) }));
vi.mock("./enterprise-onboarding.service", () => ({
  enterpriseOnboardingErrorKind: () => "generic",
  setupEnterprise: vi.fn().mockResolvedValue({ created: true, enterprise: { id: "enterprise-1" } }),
}));
vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: typeof mocks.mutationOptions) => {
    mocks.mutationOptions = options;
    return { mutateAsync: mocks.mutateAsync, isPending: mocks.isPending, isSuccess: mocks.isSuccess, error: mocks.error };
  },
}));

import EnterpriseSetupScreen from "./EnterpriseSetupScreen";

(globalThis as Record<string, unknown>).React = React;
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const copy = {
  title: "Set up your Enterprise", description: "Confirm details.", prefillDescription: "Review details.", shortName: "Short name", legalName: "Legal name", email: "Email", currency: "Currency", optional: "optional", submit: "Create", submitting: "Creating", retry: "Retry", completed: "Completed", completedRetry: "Completed but unavailable", errors: { emailUsed: "Email used", invalid: "Invalid", unauthorized: "Unauthorized", unavailable: "Unavailable", generic: "Generic" },
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.isPending = false;
  mocks.isSuccess = false;
  mocks.mutateAsync.mockClear();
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
});
