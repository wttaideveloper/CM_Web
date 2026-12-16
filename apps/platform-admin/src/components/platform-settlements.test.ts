// @vitest-environment jsdom

import { act, createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import {
  getSettlementActionLabel,
  getSettlementStatusLabel,
  settlementActionNames,
  settlementStatusPreviewStates,
} from "./platform-settlements";
import {
  formatSettlementPercentage,
  getSettlementGatewayPresentation,
  getSettlementScheduleLabelKey,
  getSettlementWeekdayLabelKey,
} from "./platform-settlements-live";
import { filterSettlements, settlementPreviews } from "./platform-settlements";

const feeCardMocks = vi.hoisted(() => ({
  getConfig: vi.fn(),
  getPolicy: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@ihp/commerce", () => ({
  getSettlementConfig: feeCardMocks.getConfig,
  getPaymentPolicy: feeCardMocks.getPolicy,
  updatePlatformSettlementConfig: feeCardMocks.update,
}));

vi.mock("@ihp/platform-enterprises", () => ({
  usePlatformEnterpriseTenants: () => ({
    data: { items: [{ id: "tenant-1", name: "Test Enterprise" }] },
  }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => {
      const translations: Record<string, string> = {
        "commerceSettlements.gatewayStripe": "Stripe",
        "commerceSettlements.gatewaySourcePlatformDefault": "Platform default",
        "commerceSettlements.effectiveGateway": "Effective payment gateway",
        "commerceSettlements.gatewaySource": "Gateway source",
        "commerceSettlements.platformControlledWarning": "Platform-Controlled Mode is active (locked to {{platformGateway}}). Per-enterprise gateway choices are overridden until Open Mode is enabled in Payment Settings.",
        "commerceSettlements.platformFeeConfirmSummary": "Confirm settings for {{enterprise}}. Selected gateway: {{selectedGateway}}. Currently effective gateway: {{effectiveGateway}} ({{gatewaySource}}).",
      };
      return Object.entries(values ?? {}).reduce(
        (message, [name, value]) => message.split(`{{${name}}}`).join(String(value)),
        translations[key] ?? key,
      );
    },
  }),
}));

import { PlatformFeeCard } from "./PlatformFeeCard";

it("maps valid settlement schedules, weekdays, and commission values for display", () => {
  expect(getSettlementScheduleLabelKey("weekly")).toBe("scheduleWeekly");
  expect(getSettlementScheduleLabelKey("unsupported")).toBeNull();
  expect(getSettlementWeekdayLabelKey(0)).toBe("weekdayMonday");
  expect(getSettlementWeekdayLabelKey(7)).toBeNull();
  expect(formatSettlementPercentage("1")).toBe("1%");
  expect(formatSettlementPercentage("invalid")).toBeNull();
});

it("settlement states and operations remain extensible and disabled-safe", async () => {
  expect(settlementStatusPreviewStates).toEqual(["pending", "processing", "completed", "failed", "cancelled"]);
  expect(getSettlementStatusLabel("processing")).toBe("Processing");
  expect(getSettlementStatusLabel("backend_review")).toBe("Backend Review");
  expect(getSettlementStatusLabel("paid")).toBe("Paid");
  expect(getSettlementStatusLabel("on_hold")).toBe("On hold");
  expect(settlementActionNames).toHaveLength(7);
  expect(getSettlementActionLabel("dry_run")).toBe("Dry run");
});

it("settlement filtering does not invent records or perform calculations", async () => {
  expect(settlementPreviews).toHaveLength(0);
  expect(filterSettlements(settlementPreviews, { search: "", enterprise: "", currency: "", status: "" })).toHaveLength(0);
});

it("gateway presentation distinguishes platform-controlled mode and effective gateway source", async () => {
  expect(getSettlementGatewayPresentation(
    { enterprise_gateway_selection: false, platform_gateway: "stripe" },
    { effective_payment_gateway: "razorpay", payment_gateway_source: "platform_default" },
  )).toEqual({
    isPlatformControlled: true,
    platformGatewayLabelKey: "gatewayStripe",
    effectiveGatewayLabelKey: "gatewayRazorpay",
    sourceLabelKey: "gatewaySourcePlatformDefault",
  });
  expect(getSettlementGatewayPresentation(
    { enterprise_gateway_selection: true, platform_gateway: "stripe" },
    { effective_payment_gateway: "paypal", payment_gateway_source: "enterprise" },
  )).toEqual({
    isPlatformControlled: false,
    platformGatewayLabelKey: "gatewayStripe",
    effectiveGatewayLabelKey: "gatewayPaypal",
    sourceLabelKey: "gatewaySourceEnterprise",
  });
});

it("gateway presentation never returns unrecognized backend enum values for display", async () => {
  expect(getSettlementGatewayPresentation(
    { enterprise_gateway_selection: false, platform_gateway: "unknown" },
    { effective_payment_gateway: null, payment_gateway_source: null },
  )).toEqual({
    isPlatformControlled: true,
    platformGatewayLabelKey: null,
    effectiveGatewayLabelKey: null,
    sourceLabelKey: null,
  });
});

it("PlatformFeeCard shows the active gateway policy and confirms before saving", async () => {
  const tenantId = "tenant-1";
  const config = {
    tenant_id: tenantId,
    schedule: "monthly",
    weekday: 1,
    month_day: 1,
    currency: "USD",
    fixed_fee: "2.00",
    min_payout: "0.00",
    hold: false,
    commission_percent: "3.5",
    effective_commission_percent: "3.5",
    payment_gateway: "paypal",
    effective_payment_gateway: "stripe",
    payment_gateway_source: "platform_default",
  };
  feeCardMocks.getConfig.mockResolvedValue(config);
  feeCardMocks.getPolicy.mockResolvedValue({
    enterprise_gateway_selection: false,
    platform_gateway: "stripe",
    settlement_mode: "manual",
    hold_days: 7,
    saved_methods_enabled: true,
  });
  feeCardMocks.update.mockResolvedValue(config);

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => {
      root.render(createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(PlatformFeeCard),
      ));
    });
    const enterpriseInput = container.querySelector<HTMLInputElement>('[role="combobox"]');
    if (!enterpriseInput) throw new Error("Enterprise searchable input was not rendered.");
    await act(async () => {
      enterpriseInput.focus();
    });
    const enterpriseOption = [...container.querySelectorAll('[role="option"]')]
      .find((option) => option.textContent === "Test Enterprise");
    if (!enterpriseOption) throw new Error("Test enterprise option was not rendered.");
    await act(async () => {
      enterpriseOption.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const loadButton = [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "commerceSettlements.loadConfig");
    if (!loadButton) throw new Error("Load configuration button was not rendered.");
    await vi.waitFor(() => {
      expect(loadButton.disabled).toBe(false);
    });
    await act(async () => {
      loadButton.click();
    });

    expect(container.textContent ?? "").toMatch(/Platform-Controlled Mode is active \(locked to Stripe\)/);
    expect(container.textContent ?? "").toMatch(/Effective payment gateway:\s*Stripe/);
    expect(container.textContent ?? "").toMatch(/Gateway source:\s*Platform default/);
    const saveButton = [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "commerceSettlements.saveConfig");
    if (!saveButton) throw new Error("Save configuration button was not rendered.");
    await act(async () => {
      saveButton.click();
    });
    expect(feeCardMocks.update).not.toHaveBeenCalled();

    const dialog = container.querySelector('[role="alertdialog"]');
    if (!dialog) throw new Error("Save confirmation dialog was not rendered.");
    expect(dialog.textContent ?? "").toMatch(/Test Enterprise/);
    const confirmButton = [...dialog.querySelectorAll("button")]
      .find((button) => button.textContent === "commerceSettlements.platformFeeConfirmSave");
    if (!confirmButton) throw new Error("Confirmation button was not rendered.");
    await act(async () => {
      confirmButton.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(feeCardMocks.update).toHaveBeenCalledOnce();
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});
