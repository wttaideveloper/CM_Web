/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exportCsv: vi.fn(),
  settlement: {
    id: "018f6b54-2a10-7cc4-8b7d-44c5f4b305a1",
    reference: "SET-1",
    tenant_id: "tenant-1",
    status: "pending",
    period_start: "2026-01-01T00:00:00Z",
    period_end: "2026-01-07T00:00:00Z",
    currency: "USD",
    base_currency: "USD",
    exchange_rate: "1.000000",
    gross_amount: "10.00",
    refund_amount: "0.00",
    commission_amount: "1.00",
    fee_amount: "0.30",
    fixed_fee_amount: "0.00",
    tax_collected: "0.00",
    net_amount: "8.70",
    items_count: 1,
    created_at: "2026-01-08T00:00:00Z",
    items: [{
      id: "item-1",
      kind: "payment",
      payment_id: "payment-1",
      refund_id: null,
      charge_currency: "USD",
      charge_amount: "10.00",
      gross: "10.00",
      commission: "1.00",
      fee: "0.30",
      fixed_fee: "0.00",
      net: "8.70",
      exchange_rate: "1.000000",
      fee_source: "estimated",
    }],
  },
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: mocks.settlement, isPending: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@ihp/commerce", () => ({
  CommerceApiError: class CommerceApiError extends Error {},
  getSettlement: vi.fn(),
  exportSettlementCsv: mocks.exportCsv,
}));
vi.mock("@ihp/ui", () => ({ ShortId: ({ value }: { value: string | null }) => <span>{value ?? ""}</span> }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import EnterpriseSettlementDetailsPanel from "./EnterpriseSettlementDetailsPanel";

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let createObjectUrl: ReturnType<typeof vi.fn>;
let revokeObjectUrl: ReturnType<typeof vi.fn>;
let anchorClick: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.exportCsv.mockReset();
  createObjectUrl = vi.fn(() => "blob:settlement-export");
  revokeObjectUrl = vi.fn();
  anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createObjectUrl });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeObjectUrl });
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  anchorClick.mockRestore();
  vi.useRealTimers();
});

describe("Enterprise settlement details CSV export", () => {
  it("downloads the backend CSV and renders the actual/estimated fee source", async () => {
    vi.useFakeTimers();
    mocks.exportCsv.mockResolvedValue(new Blob(["reference,currency\nSET-1,USD\n"], { type: "text/csv" }));
    await act(async () => root?.render(
      <EnterpriseSettlementDetailsPanel accountId="account-1" tenantId="tenant-1" enterpriseId="enterprise-1" settlementId={mocks.settlement.id} onClose={vi.fn()} />,
    ));

    expect(container?.textContent).toContain("settlementFeeSourceEstimated");
    const exportButton = [...(container?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "exportSettlementCsv");
    expect(exportButton).toBeDefined();
    await act(async () => {
      exportButton?.click();
      await Promise.resolve();
    });

    expect(mocks.exportCsv).toHaveBeenCalledWith(mocks.settlement.id, { baseUrl: "/api/enterprise-commerce" });
    expect(createObjectUrl).toHaveBeenCalledOnce();
    expect(anchorClick).toHaveBeenCalledOnce();
    expect(revokeObjectUrl).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(1000));
    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:settlement-export");
  });

  it("does not download an empty export and reports export failures", async () => {
    mocks.exportCsv.mockResolvedValueOnce(new Blob([]));
    await act(async () => root?.render(
      <EnterpriseSettlementDetailsPanel accountId="account-1" tenantId="tenant-1" enterpriseId="enterprise-1" settlementId={mocks.settlement.id} onClose={vi.fn()} />,
    ));
    const exportButton = [...(container?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "exportSettlementCsv");
    await act(async () => exportButton?.click());
    expect(container?.textContent).toContain("settlementCsvEmpty");
    expect(anchorClick).not.toHaveBeenCalled();

    mocks.exportCsv.mockRejectedValueOnce(new Error("network error"));
    await act(async () => exportButton?.click());
    expect(container?.textContent).toContain("settlementCsvFailed");
  });
});
