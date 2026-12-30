/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  currencies: { base_currency: "USD", total: 1, items: [{ code: "USD", name: "US Dollar", decimals: 2, is_active: true }] },
  settings: { enterprise_id: "enterprise-1", tenant_id: "tenant-1", allowed_currencies: null, settlement_currency: "USD", base_currency: "USD" },
  settlement: {
    id: "settlement-1", tenant_id: "tenant-1", reference: "ref-1", status: "paid",
    period_start: "2026-01-01", period_end: "2026-01-31", currency: "USD", base_currency: "USD",
    exchange_rate: "1", gross_amount: "100.00", refund_amount: "0", commission_amount: "5.00",
    fee_amount: "1.00", fixed_fee_amount: "0", tax_collected: "0", net_amount: "94.00",
    items_count: 1, created_at: "2026-02-01", items: [{
      id: "item-1", kind: "refund", charge_currency: "USD", charge_amount: "-10.00",
      gross: "-10.00", commission: "-0.50", fee: "0", fixed_fee: "0", net: "-9.50",
      service_fee: "-1.00", commission_percent: "5", commission_source: "mixed",
      commission_lines: [{ name: "Product A", commission_percent: "5", commission_amount: "0.50", source: "product" }],
    }],
  },
  refund: {
    id: "refund-1", payment_id: "payment-1", tenant_id: "tenant-1", status: "completed",
    status_label: "Completed", refund_type: "partial", amount: "12.00", currency: "USD",
    destination: "original_method", tax_refunded: "0.80", refunded_service_fee_amount: "1.20",
    created_at: "2026-02-02", actions: [],
  },
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: { queryKey: readonly unknown[] }) => {
    const key = options.queryKey;
    if (key.includes("detail") && key.includes("settlements")) {
      return { data: mocks.settlement, isPending: false, isError: false, isFetching: false, refetch: vi.fn() };
    }
    if (key.includes("detail") && key.includes("refunds")) {
      return { data: mocks.refund, isPending: false, isError: false, isFetching: false, refetch: vi.fn() };
    }
    if (key[0] === "enterprise-commerce" && key[1] === "currencies" && key[2] === "supported") {
      return { data: mocks.currencies, isPending: false, isError: false, isFetching: false, refetch: vi.fn() };
    }
    if (key[0] === "enterprise-commerce" && key[1] === "tenant-1" && key[2] === "enterprise-1") {
      return { data: mocks.settings, isPending: false, isError: false, isFetching: false, refetch: vi.fn() };
    }
    return { data: undefined, isPending: false, isError: false, isFetching: false, refetch: vi.fn() };
  },
  useMutation: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false, error: null, isSuccess: false }),
  useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueryData: vi.fn() }),
}));

vi.mock("@ihp/commerce", () => ({
  listCurrencies: vi.fn(),
  getEnterpriseCurrencies: vi.fn(),
  updateEnterpriseCurrencies: vi.fn(),
  getPaymentPolicy: vi.fn(),
  getSettlement: vi.fn(),
  getRefund: vi.fn(),
  exportSettlementCsv: vi.fn(),
  updateSettlementConfig: vi.fn(),
  CommerceApiError: class CommerceApiError extends Error {},
}));

vi.mock("@ihp/ui", () => ({
  ConfirmationDialog: () => null,
  DateCell: ({ value }: { value?: string | null }) => <span>{value}</span>,
  ShortId: ({ value }: { value?: string | null }) => <span>{value}</span>,
}));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import EnterprisePaymentCurrencyCard from "./EnterprisePaymentCurrencyCard";
import EnterpriseSettlementConfigCard from "./EnterpriseSettlementConfigCard";
import EnterpriseSettlementDetailsPanel from "./EnterpriseSettlementDetailsPanel";
import EnterpriseRefundDetailsPanel from "./EnterpriseRefundDetailsPanel";

const settlementConfig = {
  tenant_id: "tenant-1",
  schedule: "weekly",
  weekday: 0,
  month_day: 1,
  currency: "USD",
  base_currency: "USD",
  bank_currency: "EUR",
  payout_matches_base_currency: false,
  payout_account_configured: true,
  net_by_currency: null,
  effective_net_by_currency: false,
  commission_percent: null,
  effective_commission_percent: "7.5",
  fixed_fee: "0.25",
  min_payout: "10.00",
  hold: false,
  effective_buyer_service_fee_enabled: true,
  effective_buyer_service_fee_percent: "2.5",
  effective_buyer_service_fee_fixed: "0.30",
  effective_buyer_service_fee_currency: "USD",
  effective_buyer_service_fee_label: "Platform service fee",
  buyer_service_fee_taxable: true,
} as const;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("Enterprise settlement readouts", () => {
  it("shows base and payout bank currencies, configured status, and a non-blocking mismatch warning", async () => {
    await act(async () => root?.render(
      <EnterprisePaymentCurrencyCard
        accountId="account-1"
        tenantId="tenant-1"
        enterpriseId="enterprise-1"
        settlementConfig={settlementConfig}
      />,
    ));

    expect(container?.textContent).toContain("USD");
    expect(container?.textContent).toContain("EUR");
    expect(container?.textContent).toContain("configured");
    expect(container?.textContent).toContain("payoutCurrencyMismatch");
    expect(container?.querySelector('[role="status"]')).not.toBeNull();
  });

  it("shows effective commission and buyer service fee policy read-only alongside settlement settings", async () => {
    await act(async () => root?.render(
      <EnterpriseSettlementConfigCard
        config={settlementConfig}
        configQueryKey={["config"]}
        isPending={false}
        isError={false}
        error={null}
        hasDataWithoutMatch={false}
        onRetry={vi.fn()}
      />,
    ));

    const text = container?.textContent ?? "";
    expect(text).toContain("7.5");
    expect(text).toContain("0.25");
    expect(text).toContain("netByCurrencyFollowsPolicy");
    expect(text).toContain("netByCurrencyDisabled");
    expect(text).toContain("payoutCurrencyMismatch");
    expect(text).toContain("buyerPlatformServiceFee");
    expect(text).toContain("Platform service fee");
    expect(text).toContain("2.5%");
    expect(text).toContain("0.30 USD");
    expect(text).toContain("buyerServiceFeeTaxable");
    expect(container?.querySelector("input")).toBeNull();
  });

  it("renders mixed settlement commission lines and the platform service fee readout", async () => {
    await act(async () => root?.render(
      <EnterpriseSettlementDetailsPanel
        accountId="account-1"
        tenantId="tenant-1"
        enterpriseId="enterprise-1"
        settlementId="settlement-1"
        onClose={vi.fn()}
      />,
    ));

    const text = container?.textContent ?? "";
    expect(text).toContain("commissionSourceMixed");
    expect(text).toContain("commissionLines");
    expect(text).toContain("Product A");
    expect(text).toContain("platformServiceFee");
    expect(text).toContain("platformServiceFeeExclusion");
  });

  it("renders a non-zero refunded platform service fee separately from refunded tax", async () => {
    await act(async () => root?.render(
      <EnterpriseRefundDetailsPanel
        accountId="account-1"
        tenantId="tenant-1"
        enterpriseId="enterprise-1"
        refundId="refund-1"
        onClose={vi.fn()}
      />,
    ));

    const text = container?.textContent ?? "";
    expect(text).toContain("refundedServiceFee");
    expect(text).toContain("1.20 USD");
    expect(text).toContain("0.80 USD");
  });
});
