/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import ShellQuoteSummary from "./ShellQuoteSummary";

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

describe("ShellQuoteSummary", () => {
  it("renders item and charge currencies, FX, tax breakdown, warnings and expiry", async () => {
    await act(async () => {
      root?.render(
        <ShellQuoteSummary
          quote={{
            gateway: "stripe",
            item_currency: "INR",
            charge_currency: "USD",
            exchange_rate: "0.012",
            rate_updated_at: "2026-12-24T12:00:00Z",
            subtotal_amount: "100.00",
            tax_amount: "18.00",
            total_amount: "118.00",
            charge_subtotal: "1.20",
            charge_tax: "0.22",
            charge_total: "1.42",
            tax: {
              provider: "stripe_tax",
              tax_source: "manual_fallback",
              calculation_id: "taxcalc_123",
              tax_exempt: true,
              reverse_charge: true,
            },
            tax_breakdown: [{ tax_type: "gst", name: "GST", tax_amount: "0.22" }],
            warnings: ["Currency conversion is approximate"],
            quote_expires_at: "2026-12-24T12:30:00Z",
          }}
        />,
      );
    });

    const text = container?.textContent ?? "";
    expect(text).toContain("paymentFlow.itemCurrency");
    expect(text).toContain("INR");
    expect(text).toContain("paymentFlow.chargeCurrency");
    expect(text).toContain("USD");
    expect(text).toContain("0.012");
    expect(text).toContain("GST");
    expect(text).toContain("paymentFlow.taxSummary");
    expect(text).toContain("paymentFlow.taxProviderStripe");
    expect(text).toContain("paymentFlow.taxSourceManualFallback");
    expect(text).toContain("taxcalc_123");
    expect(text).toContain("paymentFlow.taxExemptBadge");
    expect(text).toContain("paymentFlow.reverseChargeBadge");
    expect(text).toContain("Currency conversion is approximate");
    expect(text).toContain("2026-12-24T12:30:00Z");
  });

  it("shows a non-blocking test-mode banner", async () => {
    await act(async () => {
      root?.render(
        <ShellQuoteSummary
          quote={{
            gateway: "test",
            charge_currency: "INR",
            charge_tax: "0.00",
            charge_total: "499.00",
          }}
        />,
      );
    });
    expect(container?.textContent).toContain("paymentFlow.testModeBanner");
  });

  it("renders the backend service fee, tax, exact grand total, and non-refundable note", async () => {
    await act(async () => {
      root?.render(
        <ShellQuoteSummary
          quote={{
            gateway: "stripe",
            item_currency: "INR",
            charge_currency: "USD",
            subtotal_amount: "9007199254740993.01",
            total_amount: "9007199254740993.14",
            charge_tax: "0.00",
            charge_total: "0.13",
            service_fee_amount: "0.10",
            charge_service_fee: "0.10",
            charge_service_fee_tax: "0.03",
            service_fee_refundable: false,
            service_fee_breakdown: { label: "Platform fee", rate_percent: "0", fixed_amount: "0.10", taxable: true, source: "platform" },
            tax: { service_fee: "0.10", grand_total: "9007199254740993.14" },
          }}
        />,
      );
    });

    const text = container?.textContent ?? "";
    expect(text).toContain("Platform fee");
    expect(text).toContain("9007199254740993.14");
    expect(text).toContain("0.10");
    expect(text).toContain("0.03");
    expect(text).toContain("paymentFlow.serviceFeeNonRefundable");
  });
});
