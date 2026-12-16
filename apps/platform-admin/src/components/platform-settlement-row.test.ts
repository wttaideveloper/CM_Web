// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

vi.mock("@ihp/commerce", () => ({
  cancelSettlement: vi.fn(),
  commercePost: vi.fn(),
  exportSettlementCsv: vi.fn(),
  failSettlement: vi.fn(),
  getSettlement: vi.fn(),
  getSettlementConfig: vi.fn(),
  listSettlements: vi.fn(),
  paySettlement: vi.fn(),
  runSettlements: vi.fn(),
  verifySettlement: vi.fn(),
  commerceGet: vi.fn(),
  updatePlatformSettlementConfig: vi.fn(),
}));

vi.mock("@ihp/platform-enterprises", () => ({
  usePlatformEnterpriseTenants: () => ({ data: { items: [] } }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        "commerceSettlements.enterprise": "Enterprise",
        "commerceSettlements.periodRangeSeparator": "to",
        "commerceSettlements.currency": "Currency",
        "commerceSettlements.notSupplied": "Not supplied",
        "commerceSettlements.createdOn": "Created",
        "commerceSettlements.paidOn": "Paid",
        "commerceSettlements.viewDetails": "View details",
        "commerceSettlements.breakdown": "Settlement breakdown",
        "commerceSettlements.breakdownCaption": "Backend settlement line items",
        "commerceSettlements.item.kind": "Type",
        "commerceSettlements.item.payment_id": "Payment ID",
        "commerceSettlements.item.refund_id": "Refund ID",
        "commerceSettlements.item.charge_currency": "Charge currency",
        "commerceSettlements.item.charge_amount": "Charge amount",
        "commerceSettlements.item.gross": "Gross",
        "commerceSettlements.item.commission": "Commission",
        "commerceSettlements.item.fee": "Fee",
        "commerceSettlements.item.fixed_fee": "Fixed fee",
        "commerceSettlements.item.net": "Net",
        "commerceSettlements.item.exchange_rate": "Exchange rate",
        "commerceSettlements.item.fee_source": "Fee source",
        "commerceSettlements.feeSource.gateway": "Gateway",
      };
      return translations[key] ?? key;
    },
  }),
}));

import { SettlementItems, SettlementRow } from "./PlatformSettlementsLiveParts";

it("formats settlement amounts, dates and statuses consistently in the table", async () => {
  const commonSettlement = {
    id: "c104a6e2-a8db-4b0d-9f2d-c23c9cce6b21",
    reference: "SET-2026-0005",
    tenant_id: "2122fbf0-64cd-4e3b-8ccb-22913912f1ea",
    period_start: "2026-11-30T13:23:00Z",
    period_end: "2026-12-02T13:03:00Z",
    currency: "INR",
    base_currency: "INR",
    exchange_rate: "1.000000",
    gross_amount: "32323.44",
    refund_amount: "0.00",
    commission_amount: "323.23",
    fee_amount: "825.20",
    fixed_fee_amount: "6.00",
    tax_collected: "0.00",
    net_amount: "31169.01",
    items_count: 2,
    created_at: "2026-12-02T13:03:00Z",
  };
  const paidSettlement = { ...commonSettlement, status: "paid", paid_at: "2026-12-06T09:26:00Z" };
  const pendingSettlement = { ...commonSettlement, id: "set-2", reference: "", status: "pending", paid_at: null };
  const onSelect = vi.fn();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      "table",
      null,
      createElement(
        "tbody",
        null,
        createElement(SettlementRow, { settlement: paidSettlement, tenantName: "Tester Shop", onSelect }),
        createElement(SettlementRow, { settlement: pendingSettlement, tenantName: "Tester Shop", onSelect: vi.fn() }),
      ),
    )));
    const display = container.textContent ?? "";
    expect(display).toContain("Tester Shop");
    expect(display).not.toContain("2122fbf0-64cd-4e3b-8ccb-22913912f1ea");
    expect(display).toContain("32,323.44 INR");
    expect(display).toContain("0.00 INR");
    expect(display).toContain("323.23 INR");
    expect(display).toContain("Paid");
    expect(display).toContain("Pending");
    expect(display).toContain("Created");
    expect(display).not.toContain("Not paid yet");
    expect(display).toContain("to");
    expect(display).not.toContain("â€“");
    expect(display).not.toContain("2026-12-06T");
    const firstRow = container.querySelector("tbody tr");
    expect(firstRow?.firstElementChild?.textContent).toContain("View details");
    await act(async () => firstRow?.querySelector("button")?.click());
    expect(onSelect).toHaveBeenCalledWith(paidSettlement.id);
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});

it("shows each settlement line item's source and charge versus payout currencies", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(SettlementItems, {
      currency: "INR",
      items: [{
        id: "line-1",
        kind: "payment",
        payment_id: "payment-1",
        charge_currency: "USD",
        charge_amount: "10.00",
        gross: "930.00",
        commission: "93.00",
        fee: "18.60",
        fixed_fee: "0.00",
        net: "818.40",
        exchange_rate: "93.000000",
        fee_source: "gateway",
      }],
    })));
    const display = container.textContent ?? "";
    expect(display).toContain("10.00 USD");
    expect(display).toContain("930.00 INR");
    expect(display).toContain("USD 1 = 93.000000 INR");
    expect(display).toContain("Gateway");
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});
