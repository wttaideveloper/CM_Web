/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@ihp/ui", () => ({
  MoneyCell: ({ value, currency }: { value: string | null; currency: string }) => <span>{value} {currency}</span>,
  ShortId: ({ value }: { value?: string | null }) => <span>{value}</span>,
  StatusPill: () => null,
  DateCell: () => null,
  ConfirmationDialog: () => null,
}));

import { SettlementItems } from "./PlatformSettlementsLiveParts";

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

describe("Platform settlement commission readout", () => {
  it("renders mixed commission sources, line data, and service-fee exclusion notice", async () => {
    await act(async () => root?.render(
      <SettlementItems
        currency="USD"
        items={[{
          id: "item-1",
          kind: "refund",
          charge_currency: "USD",
          charge_amount: "-12.00",
          gross: "-12.00",
          service_fee: "-1.00",
          commission: "-0.60",
          commission_percent: "5",
          commission_source: "mixed",
          commission_lines: [{ name: "Product A", commission_percent: "5", commission_amount: "0.60", source: "product" }],
          fee: "0",
          fixed_fee: "0",
          net: "-11.40",
        }]}
      />,
    ));

    const text = container?.textContent ?? "";
    expect(text).toContain("commerceSettlements.commissionSources.mixed");
    expect(text).toContain("Product A");
    expect(text).toContain("Commission Amount: 0.60");
    expect(text).toContain("commerceSettlements.platformServiceFeeExclusion");
  });
});
