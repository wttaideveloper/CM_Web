// @vitest-environment jsdom

import { act, createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";

const commerce = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@ihp/commerce", () => ({
  CommerceApiError: class CommerceApiError extends Error {
    readonly status: number;
    readonly errorDetail: { code?: string } | null;
    constructor(status: number, message: string, errorDetail: { code?: string } | null = null) {
      super(message);
      this.status = status;
      this.errorDetail = errorDetail;
    }
  },
  getMerchantTaxProfile: commerce.get,
  updateMerchantTaxProfile: commerce.update,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) => key === "merchantTaxProfileConfirmSummary"
      ? `Tax ID: ${values?.taxId ?? ""}`
      : key,
  }),
}));

vi.mock("./EnterpriseFinanceRecordStates", () => ({
  FinanceRecordError: () => null,
}));

import EnterpriseMerchantTaxProfileScreen from "./EnterpriseMerchantTaxProfileScreen";
import { CommerceApiError } from "@ihp/commerce";

const PROFILE = {
  country: "IN",
  state: "Karnataka",
  tax_id: "29ABCDE1234F1Z5",
  tax_id_type: "GSTIN",
  legal_name: "Example Business",
  address: "Bengaluru",
  postal_code: "560001",
  is_tax_registered: true,
  tenant_id: "2122fbf0-64cd-4e3b-8ccb-22913912f1ea",
  updated_at: "2026-10-31T10:30:00Z",
};

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

beforeEach(() => {
  vi.clearAllMocks();
  commerce.get.mockResolvedValue(PROFILE);
  commerce.update.mockResolvedValue(PROFILE);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  act(() => root.unmount());
  queryClient.clear();
  container.remove();
});

describe("Enterprise Tax Profile screen", () => {
  it("shows the editable profile and requires confirmation before updating", async () => {
    await act(async () => {
      root.render(createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(EnterpriseMerchantTaxProfileScreen, {
          accountId: "account-1",
          tenantId: PROFILE.tenant_id,
          enterpriseId: "enterprise-1",
        }),
      ));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(commerce.get).toHaveBeenCalled();
    const fetchResult = commerce.get.mock.results[0];
    if (fetchResult?.type === "return") await expect(fetchResult.value).resolves.toEqual(PROFILE);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(container.textContent).toContain("merchantTaxProfileSave");
    const jurisdictionFields = container.querySelectorAll<HTMLInputElement>('[role="combobox"]');
    expect(jurisdictionFields).toHaveLength(2);
    expect(jurisdictionFields[0]?.value).toBe("India (IN)");
    expect(jurisdictionFields[1]?.value).toBe("Karnataka");
    expect(container.querySelector<HTMLInputElement>('input[placeholder="merchantPostalCodePlaceholder"]')?.value).toBe("560001");
    const stateHelpId = jurisdictionFields[1]?.getAttribute("aria-describedby");
    expect(stateHelpId).toBeTruthy();
    expect(document.getElementById(stateHelpId ?? "")?.textContent).toBe("merchantStateHelper");
    await act(async () => {
      jurisdictionFields[1]?.focus();
    });
    const customStateOption = [...container.querySelectorAll('[role="option"]')].find((option) => option.textContent === "merchantStateCustomOption");
    await act(async () => {
      customStateOption?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(container.querySelector<HTMLInputElement>('input[placeholder="merchantStatePlaceholder"]')).not.toBeNull();
    expect([...container.querySelectorAll("button")].some((button) => button.textContent === "merchantStateUseList")).toBe(true);
    const saveButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "merchantTaxProfileSave");
    expect(saveButton).toBeDefined();

    await act(async () => {
      saveButton?.click();
    });

    const dialog = container.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("Tax ID: 29ABCDE1234F1Z5");
    expect(commerce.update).not.toHaveBeenCalled();

    const confirmButton = [...(dialog?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "merchantTaxProfileConfirmSave");
    await act(async () => {
      confirmButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(commerce.update).toHaveBeenCalledOnce();
    expect(commerce.update).toHaveBeenCalledWith(expect.objectContaining({ postal_code: "560001" }), expect.anything());
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it("requires a US postal code before opening the save confirmation", async () => {
    commerce.get.mockResolvedValue({ ...PROFILE, country: "US", state: "CA", postal_code: null });
    await act(async () => {
      root.render(createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(EnterpriseMerchantTaxProfileScreen, {
          accountId: "account-1",
          tenantId: PROFILE.tenant_id,
          enterpriseId: "enterprise-1",
        }),
      ));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    const saveButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "merchantTaxProfileSave");
    await act(async () => {
      saveButton?.click();
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toBe("merchantTaxProfilePostalCodeRequired");
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    expect(commerce.update).not.toHaveBeenCalled();
  });

  it("shows a specific message when the backend rejects an invalid India or US state", async () => {
    commerce.get.mockResolvedValue({ ...PROFILE, country: "US", state: "SO", postal_code: "10001" });
    commerce.update.mockRejectedValue(new CommerceApiError(422, "Invalid state", { code: "invalid_state" }));
    await act(async () => {
      root.render(createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(EnterpriseMerchantTaxProfileScreen, {
          accountId: "account-1",
          tenantId: PROFILE.tenant_id,
          enterpriseId: "enterprise-1",
        }),
      ));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    const saveButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "merchantTaxProfileSave");
    await act(async () => {
      saveButton?.click();
    });
    const confirmButton = [...(container.querySelector('[role="alertdialog"]')?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "merchantTaxProfileConfirmSave");
    await act(async () => {
      confirmButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toBe("merchantTaxProfileInvalidState");
  });
});
