// @vitest-environment jsdom

import { act, createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import platformEnglish from "../i18n/locales/en/platform";

const mocks = vi.hoisted(() => ({
  runSettlements: vi.fn(),
  getConfig: vi.fn(),
  getPolicy: vi.fn(),
  updateConfig: vi.fn(),
}));

vi.mock("@ihp/commerce", () => ({
  CommerceApiError: class CommerceApiError extends Error {
    status?: number;
  },
  getSettlementConfig: mocks.getConfig,
  getPaymentPolicy: mocks.getPolicy,
  runSettlements: mocks.runSettlements,
  commerceGet: vi.fn(),
  updatePlatformSettlementConfig: mocks.updateConfig,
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
        "commerceSettlements.enterprise": "Enterprise",
        "commerceSettlements.tenantId": "Enterprise ID",
        "commerceSettlements.enterpriseNameUnavailable": "Enterprise name unavailable",
        "commerceSettlements.frequency": "Settlement frequency",
        "commerceSettlements.scheduleWeekly": "Weekly",
        "commerceSettlements.scheduleMonthly": "Monthly",
        "commerceSettlements.weekday": "Weekly weekday",
        "commerceSettlements.weekdayMonday": "Monday",
        "commerceSettlements.monthDay": "Monthly day",
        "commerceSettlements.monthDayValue": "Day {{day}} of each month",
        "commerceSettlements.currency": "Settlement currency",
        "commerceSettlements.minimumPayout": "Minimum payout",
        "commerceSettlements.commission": "Commission",
        "commerceSettlements.effectiveCommission": "Effective commission",
        "commerceSettlements.fixedFees": "Fixed fees",
        "commerceSettlements.invalidFixedFeeRequired": "Enter a fixed fee of 0 or more. Use 0 for no fixed fee.",
        "commerceSettlements.holdStatus": "Hold status",
        "commerceSettlements.payoutAccount": "Payout account",
        "commerceSettlements.lastRun": "Last run",
        "commerceSettlements.updatedAt": "Updated at",
        "commerceSettlements.gatewayConfigured": "Payment gateway configured",
        "commerceSettlements.notSupplied": "Not supplied",
        "commerceSettlements.runTitle": "Run settlement",
        "commerceSettlements.loadConfig": "Load config",
        "commerceSettlements.saveConfig": "Save config",
        "commerceSettlements.netByCurrency": "Settlement currency netting",
        "commerceSettlements.platformFeeConfirmSave": "Confirm and save",
        "commerceSettlements.dryRun": "Dry run",
        "commerceSettlements.previewDryRun": "Preview dry run",
        "commerceSettlements.searchEnterprises": "Search enterprises",
        "commerceSettlements.allDueEnterprises": "All due enterprises",
        "commerceSettlements.runConfirm": "This starts a real settlement run for {{scope}}.",
        "commerceSettlements.dryRunConfirm": "This previews a settlement run for {{scope}}. No changes will be made.",
        "commerceSettlements.confirmDryRunTitle": "Preview settlement run?",
        "commerceSettlements.confirmRun": "Confirm settlement run",
        "commerceSettlements.cancel": "Cancel",
        "commerceSettlements.runSummary": "{{businesses}} enterprises checked: {{created}} settlements created, {{skipped}} skipped, {{failed}} failed.",
        "commerceSettlements.dryRunSummary": "Preview: {{items}} line items; projected net payout {{net}} {{currency}}. {{message}}",
        "commerceSettlements.dryRunRequiresEnterprise": "Select one enterprise before previewing; the backend does not allow an all-enterprise dry run.",
      };
      return Object.entries(values ?? {}).reduce(
        (message, [name, value]) => message.split(`{{${name}}}`).join(String(value)),
        translations[key] ?? key,
      );
    },
  }),
}));

import { PlatformFeeCard, RunSettlementCard, SettlementConfigData } from "./PlatformSettlementConfigParts";
import { SettlementItems } from "./PlatformSettlementsLiveParts";
import { getSettlementNettingLabelKey } from "./platform-settlements-live";

it("provides English labels for commerce settlement, payment policy, and currency settings", () => {
  const keys = [
    "tenantId",
    "frequency",
    "weekday",
    "weekdayMonday",
    "weekdayTuesday",
    "weekdayWednesday",
    "weekdayThursday",
    "weekdayFriday",
    "weekdaySaturday",
    "weekdaySunday",
    "monthDay",
    "monthDayValue",
    "currency",
    "minimumPayout",
    "commission",
    "effectiveCommission",
    "fixedFees",
    "holdStatus",
    "yes",
    "no",
    "payoutAccount",
    "payoutAccountWithheld",
    "lastRun",
    "updatedAt",
    "effectiveGateway",
    "gatewaySource",
    "gatewayConfigured",
    "baseCurrency",
    "bankCurrency",
    "payoutMatchesBaseCurrency",
    "payoutAccountConfigured",
    "payoutCurrencyMismatch",
    "effectiveNetByCurrency",
    "netByCurrency",
    "nettingPlatformDefault",
    "nettingPerCurrency",
    "nettingInSettlementCurrency",
    "scheduleDaily",
    "scheduleWeekly",
    "scheduleMonthly",
    "gatewayStripe",
    "gatewayRazorpay",
    "gatewayPaypal",
    "gatewayPlaid",
    "gatewayTest",
    "gatewaySourceEnterprise",
    "gatewaySourcePlatformDefault",
    "sessionExpired",
    "accessDenied",
    "resourceNotFound",
    "invalidRequest",
    "dataUnavailable",
    "payoutStatusPending",
    "payoutStatusProcessing",
    "payoutStatusCompleted",
    "payoutStatusFailed",
    "payoutStatusCancelled",
    "payoutStatusOnHold",
    "payoutStatusRequiresAction",
    "payoutStatusRetrying",
    "payoutStatusUnknown",
    "item.kind",
    "item.payment_id",
    "item.refund_id",
    "item.charge_currency",
    "item.charge_amount",
    "item.gross",
    "item.commission",
    "item.fee",
    "item.fixed_fee",
    "item.net",
    "item.exchange_rate",
    "item.fee_source",
    "feeSource.gateway",
    "feeSource.estimated",
  ];

  for (const key of keys) {
    expect(platformEnglish.commerceSettlements).toHaveProperty(key);
  }

  const currencyKeys = [
    "reviewCurrency",
    "addCurrencyConfirmTitle",
    "addCurrencyConfirmDescription",
    "confirmAddCurrency",
  ];
  for (const key of currencyKeys) {
    expect(platformEnglish.currencyForms).toHaveProperty(key);
  }

  const paymentPolicyKeys = [
    "platformControlledMode",
    "openMode",
    "enabled",
    "disabled",
    "platformControlledHelper",
    "openModeHelper",
    "defaultGatewayHelper",
    "settlementModeHelper",
    "savedMethodsHelper",
    "confirmDescription",
  ];
  for (const key of paymentPolicyKeys) {
    expect(platformEnglish.paymentPolicy).toHaveProperty(key);
  }
});

it("formats settlement settings and displays only the schedule-relevant date field", async () => {
  const config = {
    tenant_id: "2122fbf0-64cd-4e3b-8ccb-22913912f1ea",
    schedule: "weekly",
    weekday: 0,
    month_day: 1,
    currency: "INR",
    min_payout: "0.00",
    commission_percent: "1",
    effective_commission_percent: "2",
    fixed_fee: "1.00",
    hold: false,
    last_run_at: "2026-12-07T12:02:09.670348",
    updated_at: "2026-12-08T08:34:55.417148",
    payment_gateway_configured: true,
    base_currency: "USD",
    bank_currency: "EUR",
    payout_matches_base_currency: false,
    payout_account_configured: true,
    net_by_currency: true,
    effective_net_by_currency: false,
  };
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(SettlementConfigData, { config, tenantName: "Tester Shop" })));
    const weeklyText = container.textContent ?? "";
    expect(weeklyText).toContain("Tester Shop");
    expect(weeklyText).toContain("2122fbf0…f1ea");
    expect(weeklyText).not.toContain(config.tenant_id);
    expect(weeklyText).toContain("Weekly");
    expect(weeklyText).toContain("Monday");
    expect(weeklyText).not.toContain("Monthly day");
    expect(weeklyText).toContain("0.00 INR");
    expect(weeklyText).toContain("1.00 INR");
    expect(weeklyText).toContain("1%");
    expect(weeklyText).toContain("USD");
    expect(weeklyText).toContain("EUR");
    expect(weeklyText).toContain("commerceSettlements.nettingInSettlementCurrency");
    expect(weeklyText).toContain("commerceSettlements.payoutCurrencyMismatch");
    expect(weeklyText).not.toContain("2026-12-08T");

    await act(async () => root.render(createElement(SettlementConfigData, { config: { ...config, schedule: "monthly" } })));
    const monthlyText = container.textContent ?? "";
    expect(monthlyText).toContain("Day 1 of each month");
    expect(monthlyText).not.toContain("Weekly weekday");
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});

it("labels explicit and effective settlement netting from the backend flags", () => {
  expect(getSettlementNettingLabelKey(true)).toBe("nettingPerCurrency");
  expect(getSettlementNettingLabelKey(false)).toBe("nettingInSettlementCurrency");
  expect(getSettlementNettingLabelKey(null)).toBe("nettingPlatformDefault");
});

it("labels gateway-reported and estimated fees distinctly in settlement details", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(SettlementItems, {
      currency: "USD",
      items: [
        { id: "item-gateway", kind: "payment", charge_currency: "USD", charge_amount: "10.00", gross: "10.00", commission: "1.00", fee: "0.30", fixed_fee: "0.00", net: "8.70", fee_source: "gateway" },
        { id: "item-estimated", kind: "payment", charge_currency: "USD", charge_amount: "10.00", gross: "10.00", commission: "1.00", fee: "0.30", fixed_fee: "0.00", net: "8.70", fee_source: "estimated" },
      ],
    })));
    expect(container.textContent).toContain("commerceSettlements.feeSource.gateway");
    expect(container.textContent).toContain("commerceSettlements.feeSource.estimated");
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});

it("waits for confirmation and refreshes payout attempts after a real settlement run", async () => {
  mocks.runSettlements.mockReset();
  mocks.runSettlements.mockResolvedValue({ message: "Settlement created." });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(RunSettlementCard),
    )));
    const enterpriseInput = container.querySelector<HTMLInputElement>('[role="combobox"]');
    if (!enterpriseInput) throw new Error("Enterprise searchable input was not rendered.");
    await act(async () => enterpriseInput.focus());
    const enterpriseOption = [...container.querySelectorAll('[role="option"]')]
      .find((option) => option.textContent === "Test Enterprise");
    if (!enterpriseOption) throw new Error("Test enterprise option was not rendered.");
    await act(async () => {
      enterpriseOption.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

    const runButton = [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "Run settlement");
    if (!runButton) throw new Error("Settlement run button was not rendered.");
    await act(async () => runButton.click());
    expect(mocks.runSettlements).not.toHaveBeenCalled();

    const dialog = container.querySelector('[role="alertdialog"]');
    if (!dialog) throw new Error("Settlement confirmation dialog was not rendered.");
    const confirmButton = [...dialog.querySelectorAll("button")]
      .find((button) => button.textContent === "Confirm settlement run");
    if (!confirmButton) throw new Error("Settlement confirmation action was not rendered.");
    await act(async () => {
      confirmButton.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.runSettlements).toHaveBeenCalledWith(
      { tenant_id: "tenant-1", force: false, dry_run: false },
      expect.anything(),
    );
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["platform-commerce", "payout-attempts"] });
    expect(container.textContent).toContain("Settlement created.");
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});

it("reports per-enterprise outcomes and flags partial failures from an all-due run", async () => {
  mocks.runSettlements.mockReset();
  mocks.runSettlements.mockResolvedValue({ businesses: 4, created: 2, skipped: 1, failed: 1 });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(RunSettlementCard),
    )));
    const runButton = [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "Run settlement");
    if (!runButton) throw new Error("Settlement run button was not rendered.");
    await act(async () => runButton.click());
    const dialog = container.querySelector('[role="alertdialog"]');
    if (!dialog) throw new Error("Settlement confirmation dialog was not rendered.");
    const confirmButton = [...dialog.querySelectorAll("button")]
      .find((button) => button.textContent === "Confirm settlement run");
    if (!confirmButton) throw new Error("Settlement confirmation action was not rendered.");
    await act(async () => {
      confirmButton.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.runSettlements).toHaveBeenCalledWith(
      { tenant_id: null, force: false, dry_run: false },
      expect.anything(),
    );
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("4 enterprises checked: 2 settlements created, 1 skipped, 1 failed.");
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});

it("sends the selected net_by_currency value through the platform settlement config update", async () => {
  mocks.getConfig.mockReset().mockResolvedValue({
    tenant_id: "tenant-1",
    schedule: "weekly",
    weekday: 0,
    month_day: 1,
    currency: "USD",
    commission_percent: "5",
    effective_commission_percent: "5",
    fixed_fee: "0.00",
    min_payout: "0.00",
    hold: false,
    net_by_currency: null,
    effective_net_by_currency: true,
    base_currency: "USD",
    bank_currency: "EUR",
    payout_matches_base_currency: false,
    payout_account_configured: true,
  });
  mocks.getPolicy.mockReset().mockResolvedValue({ enterprise_gateway_selection: true, platform_gateway: "stripe" });
  mocks.updateConfig.mockReset().mockResolvedValue({});
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(PlatformFeeCard),
    )));
    const enterpriseInput = container.querySelector<HTMLInputElement>('[role="combobox"]');
    if (!enterpriseInput) throw new Error("Enterprise searchable input was not rendered.");
    await act(async () => enterpriseInput.focus());
    const enterpriseOption = [...container.querySelectorAll('[role="option"]')]
      .find((option) => option.textContent === "Test Enterprise");
    if (!enterpriseOption) throw new Error("Test enterprise option was not rendered.");
    await act(async () => {
      enterpriseOption.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    const loadButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Load config");
    if (!loadButton) throw new Error("Load config button was not rendered.");
    await act(async () => {
      loadButton.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    const netting = container.querySelector("select");
    if (!netting) throw new Error("Netting selector was not rendered.");
    await act(async () => {
      netting.value = "true";
      netting.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const saveButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Save config");
    if (!saveButton) throw new Error("Save config button was not rendered.");
    await act(async () => saveButton?.click());
    const dialog = container.querySelector('[role="alertdialog"]');
    const confirmButton = [...(dialog?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "Confirm and save");
    if (!confirmButton) throw new Error("Platform fee confirmation button was not rendered.");
    await act(async () => {
      confirmButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.updateConfig).toHaveBeenCalledWith(
      "tenant-1",
      expect.objectContaining({ net_by_currency: true, commission_percent: "5", fixed_fee: "0.00", hold: false }),
      expect.anything(),
    );
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});

it("preserves inherited commission and gateway defaults when changing hold settings", async () => {
  mocks.getConfig.mockReset().mockResolvedValue({
    tenant_id: "tenant-1",
    schedule: "weekly",
    weekday: 0,
    month_day: 1,
    currency: "USD",
    commission_percent: null,
    effective_commission_percent: "10",
    fixed_fee: "0.00",
    min_payout: "0.00",
    hold: false,
    net_by_currency: null,
    effective_net_by_currency: true,
    payment_gateway: null,
    effective_payment_gateway: "stripe",
    base_currency: "USD",
    bank_currency: "EUR",
    payout_matches_base_currency: false,
    payout_account_configured: true,
  });
  mocks.getPolicy.mockReset().mockResolvedValue({ enterprise_gateway_selection: true, platform_gateway: "stripe" });
  mocks.updateConfig.mockReset().mockResolvedValue({});
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(PlatformFeeCard),
    )));
    const enterpriseInput = container.querySelector<HTMLInputElement>('[role="combobox"]');
    if (!enterpriseInput) throw new Error("Enterprise searchable input was not rendered.");
    await act(async () => enterpriseInput.focus());
    const enterpriseOption = [...container.querySelectorAll('[role="option"]')]
      .find((option) => option.textContent === "Test Enterprise");
    if (!enterpriseOption) throw new Error("Test enterprise option was not rendered.");
    await act(async () => {
      enterpriseOption.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    const loadButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Load config");
    if (!loadButton) throw new Error("Load config button was not rendered.");
    await act(async () => {
      loadButton.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

    const commissionInput = [...container.querySelectorAll<HTMLInputElement>("input")]
      .find((input) => !input.hasAttribute("role") && Boolean(input.placeholder));
    if (!commissionInput) throw new Error(`Commission override input was not rendered. Inputs: ${[...container.querySelectorAll<HTMLInputElement>("input")].map((input) => `${input.placeholder}|${input.getAttribute("role")}|${input.type}`).join(", ")}`);
    expect(commissionInput.value).toBe("");
    expect(container.textContent).toContain("Effective commission");

    const holdCheckbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (!holdCheckbox) throw new Error("Hold checkbox was not rendered.");
    await act(async () => holdCheckbox.click());
    const saveButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Save config");
    if (!saveButton) throw new Error("Save config button was not rendered.");
    await act(async () => saveButton?.click());
    const dialog = container.querySelector('[role="alertdialog"]');
    const confirmButton = [...(dialog?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "Confirm and save");
    if (!confirmButton) throw new Error("Platform fee confirmation button was not rendered.");
    await act(async () => {
      confirmButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.updateConfig).toHaveBeenCalledWith(
      "tenant-1",
      expect.objectContaining({
        hold: true,
        commission_percent: null,
        payment_gateway: null,
      }),
      expect.anything(),
    );
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});

it("supports setting and clearing a commission override", async () => {
  mocks.getConfig.mockReset().mockResolvedValue({
    tenant_id: "tenant-1",
    schedule: "weekly",
    weekday: 0,
    month_day: 1,
    currency: "USD",
    commission_percent: "5",
    effective_commission_percent: "10",
    fixed_fee: "0.00",
    min_payout: "0.00",
    hold: false,
    net_by_currency: null,
    effective_net_by_currency: true,
    payment_gateway: null,
    effective_payment_gateway: "stripe",
  });
  mocks.getPolicy.mockReset().mockResolvedValue({ enterprise_gateway_selection: true, platform_gateway: "stripe" });
  mocks.updateConfig.mockReset().mockResolvedValue({});
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(PlatformFeeCard),
    )));
    const enterpriseInput = container.querySelector<HTMLInputElement>('[role="combobox"]');
    if (!enterpriseInput) throw new Error("Enterprise searchable input was not rendered.");
    await act(async () => enterpriseInput.focus());
    const enterpriseOption = [...container.querySelectorAll('[role="option"]')]
      .find((option) => option.textContent === "Test Enterprise");
    if (!enterpriseOption) throw new Error("Test enterprise option was not rendered.");
    await act(async () => {
      enterpriseOption.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    const loadButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Load config");
    if (!loadButton) throw new Error("Load config button was not rendered.");
    await act(async () => {
      loadButton.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

    const commissionInput = [...container.querySelectorAll<HTMLInputElement>("input")]
      .find((input) => !input.hasAttribute("role") && Boolean(input.placeholder));
    if (!commissionInput) throw new Error("Commission override input was not rendered.");
    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      valueSetter?.call(commissionInput, "12");
      commissionInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    let saveButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Save config");
    if (!saveButton) throw new Error("Save config button was not rendered.");
    await act(async () => saveButton?.click());
    let dialog = container.querySelector('[role="alertdialog"]');
    let confirmButton = [...(dialog?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "Confirm and save");
    if (!confirmButton) throw new Error("Platform fee confirmation button was not rendered.");
    await act(async () => {
      confirmButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(mocks.updateConfig).toHaveBeenLastCalledWith(
      "tenant-1",
      expect.objectContaining({ commission_percent: "12" }),
      expect.anything(),
    );

    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      valueSetter?.call(commissionInput, "");
      commissionInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    saveButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Save config");
    if (!saveButton) throw new Error("Save config button was not rendered.");
    await act(async () => saveButton?.click());
    dialog = container.querySelector('[role="alertdialog"]');
    confirmButton = [...(dialog?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "Confirm and save");
    if (!confirmButton) throw new Error("Platform fee confirmation button was not rendered.");
    await act(async () => {
      confirmButton?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(mocks.updateConfig).toHaveBeenLastCalledWith(
      "tenant-1",
      expect.objectContaining({ commission_percent: null }),
      expect.anything(),
    );
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});

it("blocks a blank fixed fee and sends explicit zero to clear a non-zero override", async () => {
  mocks.getConfig.mockReset().mockResolvedValue({
    tenant_id: "tenant-1",
    schedule: "weekly",
    weekday: 0,
    month_day: 1,
    currency: "USD",
    commission_percent: null,
    effective_commission_percent: "10",
    fixed_fee: "2.50",
    min_payout: "0.00",
    hold: false,
    net_by_currency: null,
    effective_net_by_currency: true,
    payment_gateway: null,
    effective_payment_gateway: "stripe",
  });
  mocks.getPolicy.mockReset().mockResolvedValue({ enterprise_gateway_selection: true, platform_gateway: "stripe" });
  mocks.updateConfig.mockReset().mockResolvedValue({});
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(PlatformFeeCard),
    )));
    const enterpriseInput = container.querySelector<HTMLInputElement>('[role="combobox"]');
    if (!enterpriseInput) throw new Error("Enterprise searchable input was not rendered.");
    await act(async () => enterpriseInput.focus());
    const enterpriseOption = [...container.querySelectorAll('[role="option"]')]
      .find((option) => option.textContent === "Test Enterprise");
    if (!enterpriseOption) throw new Error("Test enterprise option was not rendered.");
    await act(async () => {
      enterpriseOption.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    const loadButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Load config");
    if (!loadButton) throw new Error("Load config button was not rendered.");
    await act(async () => {
      loadButton.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

    const fixedFeeInput = [...container.querySelectorAll<HTMLInputElement>("input")]
      .find((input) => input.placeholder === "commerceSettlements.fixedFeePlaceholder" || input.placeholder === "e.g., 2.50");
    if (!fixedFeeInput) throw new Error("Fixed fee input was not rendered.");
    expect(fixedFeeInput.value).toBe("2.50");

    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      valueSetter?.call(fixedFeeInput, "");
      fixedFeeInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const saveButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Save config");
    if (!saveButton) throw new Error("Save config button was not rendered.");
    await act(async () => saveButton.click());

    expect(container.textContent).toContain("Enter a fixed fee of 0 or more");
    expect(mocks.updateConfig).not.toHaveBeenCalled();

    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      valueSetter?.call(fixedFeeInput, "0.00");
      fixedFeeInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => saveButton.click());
    const dialog = container.querySelector('[role="alertdialog"]');
    const confirmButton = [...(dialog?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "Confirm and save");
    if (!confirmButton) throw new Error("Platform fee confirmation button was not rendered.");
    await act(async () => {
      confirmButton.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.updateConfig).toHaveBeenCalledWith(
      "tenant-1",
      expect.objectContaining({ fixed_fee: "0.00" }),
      expect.anything(),
    );
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});

it("requires a selected enterprise for a confirmed dry run without saving", async () => {
  mocks.runSettlements.mockReset();
  mocks.runSettlements.mockResolvedValue({ message: "No eligible transactions.", settlement: null });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(RunSettlementCard),
    )));
    const dryRunCheckbox = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[1];
    if (!dryRunCheckbox) throw new Error("Dry-run checkbox was not rendered.");
    expect(dryRunCheckbox.disabled).toBe(true);
    const enterpriseInput = container.querySelector<HTMLInputElement>('[role="combobox"]');
    if (!enterpriseInput) throw new Error("Enterprise searchable input was not rendered.");
    await act(async () => enterpriseInput.focus());
    const enterpriseOption = [...container.querySelectorAll('[role="option"]')]
      .find((option) => option.textContent === "Test Enterprise");
    if (!enterpriseOption) throw new Error("Test enterprise option was not rendered.");
    await act(async () => {
      enterpriseOption.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 25));
    });

    expect(dryRunCheckbox.disabled).toBe(false);
    await act(async () => dryRunCheckbox.click());

    const previewButton = [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "Preview dry run");
    if (!previewButton) throw new Error("Dry-run preview button was not rendered.");
    await act(async () => previewButton.click());
    const dialog = container.querySelector('[role="alertdialog"]');
    if (!dialog) throw new Error("Dry-run confirmation dialog was not rendered.");
    const confirmButton = [...dialog.querySelectorAll("button")]
      .find((button) => button.textContent === "Preview dry run");
    if (!confirmButton) throw new Error("Dry-run confirmation action was not rendered.");
    await act(async () => {
      confirmButton.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.runSettlements).toHaveBeenCalledWith(
      { tenant_id: "tenant-1", force: false, dry_run: true },
      expect.anything(),
    );
    expect(invalidateQueries).not.toHaveBeenCalled();
    expect(container.textContent).toContain("No eligible transactions.");
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});
