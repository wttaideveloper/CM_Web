/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrencyResponse } from "@ihp/commerce";
import type {
  ApplicantVerificationFee,
  PhysicianApplication,
} from "@ihp/physician-onboarding/types";
import { CountryRuleEditor } from "./CountryRuleEditor";
import { PhysicianReviewDetail } from "./PhysicianReviewDetail";
import { VerificationFeeFields } from "./VerificationFeeFields";
import { VerificationFeeReviewPanel } from "./VerificationFeeReviewPanel";

const mockData = vi.hoisted(() => ({
  application: null as PhysicianApplication | null,
  verification: null as { fee: ApplicantVerificationFee | null } | null,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQuery: ({ queryKey }: { queryKey: readonly unknown[] }) => {
    const key = String(queryKey[0] ?? "");
    if (key === "physician-application") {
      return {
        data: mockData.application,
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      };
    }
    return {
      data: mockData.verification,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
  },
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("./PhysicianApplicationSummary", () => ({
  PhysicianApplicationSummary: () => null,
}));
vi.mock("./PhysicianDocumentsPanel", () => ({
  PhysicianDocumentsPanel: () => null,
}));
vi.mock("./PhysicianVerificationPanel", () => ({
  PhysicianVerificationPanel: () => null,
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mockData.application = null;
  mockData.verification = null;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("Physician onboarding cross-module integrations", () => {
  it("loads active Commerce currencies in VerificationFeeFields and surfaces retry on error", async () => {
    const onUpdate = vi.fn();
    const onRetryCurrencies = vi.fn();
    const currencies: CurrencyResponse[] = [
      {
        code: "INR",
        name: "Indian Rupee",
        symbol: "₹",
        decimals: 2,
        is_active: true,
        is_base: true,
      },
      {
        code: "ZZZ",
        name: "Inactive Currency",
        symbol: "Z",
        decimals: 2,
        is_active: false,
        is_base: false,
      },
    ];

    await act(async () => {
      root?.render(
        <VerificationFeeFields
          form={{
            enabled: true,
            amount: 500,
            currency: null,
            prices_include_tax: true,
            collect_before: "submit",
            waived_countries: [],
            waived_professions: [],
            description: "Fee",
          }}
          countries={[]}
          professions={[]}
          currencies={currencies}
          countriesLoading={false}
          professionsLoading={false}
          currenciesLoading={false}
          currenciesError={true}
          listError={false}
          onUpdate={onUpdate}
          onToggleListValue={vi.fn()}
          onRetryCurrencies={onRetryCurrencies}
          onRetryLists={vi.fn()}
        />,
      );
    });

    const currencyCombo = container?.querySelector<HTMLInputElement>(
      'input[role="combobox"]',
    );
    expect(currencyCombo).not.toBeNull();
    await act(async () => {
      currencyCombo?.focus();
    });

    expect(container?.textContent).toContain("INR — Indian Rupee");
    expect(container?.textContent).not.toContain("Inactive Currency");
    expect(container?.textContent).toContain("setup.feeCurrencyError");
  });

  it("populates ISO-2 and country name from the platform catalog in CountryRuleEditor", async () => {
    await act(async () => {
      root?.render(
        <CountryRuleEditor onCancel={vi.fn()} onRequestSave={vi.fn()} />,
      );
    });

    const countryCombo = container?.querySelector<HTMLInputElement>(
      'input[role="combobox"]',
    );
    expect(countryCombo).not.toBeNull();
    await act(async () => {
      countryCombo?.focus();
    });

    const options = Array.from(
      container?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [],
    );
    const indiaOption = options.find((option) =>
      option.textContent?.includes("(IN)"),
    );
    expect(indiaOption).toBeDefined();
    await act(async () => {
      indiaOption?.click();
    });

    const inputs = Array.from(
      container?.querySelectorAll<HTMLInputElement>("input") ?? [],
    );
    expect(inputs.some((input) => input.value === "IN")).toBe(true);
    expect(inputs.some((input) => input.value === "India")).toBe(true);
  });

  it("links VerificationFeeReviewPanel payment_id to Commerce Transactions", async () => {
    await act(async () => {
      root?.render(
        <VerificationFeeReviewPanel
          applicationId="app-1"
          fee={{
            enabled: true,
            required: true,
            state: "paid",
            amount: 500,
            currency: "INR",
            prices_include_tax: true,
            collect_before: "submit",
            description: "Fee",
            can_pay: false,
            checkout: null,
            payment_id: "pay-12345678",
            paid_at: "2026-12-20T00:00:00Z",
            waived_reason: null,
          }}
          onWaiverSuccess={vi.fn()}
        />,
      );
    });

    const link = container?.querySelector<HTMLAnchorElement>(
      'a[href="/commerce/transactions?id=pay-12345678"]',
    );
    expect(link).not.toBeNull();
    expect(container?.textContent).toContain("review.paymentRecord");
  });

  it("renders View Enterprise link on approved applications with enterprise_id", async () => {
    mockData.application = {
      id: "app-1",
      enterprise_id: "ent-99",
      status: "approved",
      can_edit: false,
      can_submit: false,
      missing: [],
      full_name: "Dr. Example",
      email: "dr@example.test",
      documents: [],
      history: [],
      created_at: "2026-12-20T00:00:00Z",
      updated_at: "2026-12-20T00:00:00Z",
    };

    await act(async () => {
      root?.render(<PhysicianReviewDetail applicationId="app-1" />);
    });

    const enterpriseLink = container?.querySelector<HTMLAnchorElement>(
      'a[href="/enterprises/ent-99"]',
    );
    expect(enterpriseLink).not.toBeNull();
    expect(enterpriseLink?.textContent).toContain("review.viewEnterprise");
  });
});
