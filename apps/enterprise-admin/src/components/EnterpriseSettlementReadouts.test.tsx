/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  currencies: { base_currency: "USD", total: 1, items: [{ code: "USD", name: "US Dollar", decimals: 2, is_active: true }] },
  settings: { enterprise_id: "enterprise-1", tenant_id: "tenant-1", allowed_currencies: null, settlement_currency: "USD", base_currency: "USD" },
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: { queryKey: readonly unknown[] }) => {
    const key = options.queryKey;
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
  updateSettlementConfig: vi.fn(),
  CommerceApiError: class CommerceApiError extends Error {},
}));

vi.mock("@ihp/ui", () => ({ ConfirmationDialog: () => null }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import EnterprisePaymentCurrencyCard from "./EnterprisePaymentCurrencyCard";
import EnterpriseSettlementConfigCard from "./EnterpriseSettlementConfigCard";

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

  it("shows effective commission, fixed fee, netting policy, and currency matching without edit controls", async () => {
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
    expect(container?.querySelector("input")).toBeNull();
  });
});
