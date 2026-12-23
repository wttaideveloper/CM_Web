/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useProviderVerificationCheckout } from "./useProviderVerificationCheckout";
import { useProviderVerificationPaymentReturn } from "./useProviderVerificationPaymentReturn";

const mocks = vi.hoisted(() => ({
  getQuote: vi.fn(),
  createPayment: vi.fn(),
  verifyPayment: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("./provider-verification-payment", () => ({
  getVerificationPaymentQuote: mocks.getQuote,
  createVerificationPayment: mocks.createPayment,
  verifyVerificationPayment: mocks.verifyPayment,
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const checkout = {
  purchase_type: "provider_verification" as const,
  purchase_id: "application-1",
  currency: "INR",
};

const applicant = {
  applicationId: "application-1",
  name: "Alex Provider",
  email: "alex@example.test",
  country: "IN",
};

const quote = {
  gateway: "razorpay" as const,
  quote_key: "quote-1",
  charge_currency: "INR",
  charge_total: "499.00",
  charge_tax: "0.00",
  description: "Provider verification",
};

const createdPayment = {
  payment: { id: "payment-1", status: "pending" },
  checkout: {
    gateway: "razorpay" as const,
    key_id: "razorpay-key",
    order_id: "order-1",
    amount: 49900,
    currency: "INR",
  },
};

type RazorpayOptions = ConstructorParameters<
  NonNullable<Window["Razorpay"]>
>[0];

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let queryClient: QueryClient;

function PaymentFlowHarness() {
  const flow = useProviderVerificationCheckout(checkout, applicant);
  return (
    <div>
      <span data-testid="cancelled">{String(flow.cancelled)}</span>
      <span data-testid="busy">{String(flow.busy)}</span>
      <span data-testid="notice">{flow.notice ?? ""}</span>
      <span data-testid="error">{flow.error ?? ""}</span>
      <span data-testid="quote">{String(Boolean(flow.quote))}</span>
      <span data-testid="payment">{String(Boolean(flow.payment))}</span>
      <button type="button" onClick={() => void flow.startQuote()}>
        Get quote
      </button>
      <button type="button" onClick={() => void flow.confirmQuote()}>
        Start checkout
      </button>
    </div>
  );
}

function PaymentReturnHarness() {
  const paymentReturn = useProviderVerificationPaymentReturn(
    "payment-1",
    true,
    false,
  );
  return (
    <div>
      <span data-testid="cancelled">{String(paymentReturn.cancelled)}</span>
      <span data-testid="busy">{String(paymentReturn.busy)}</span>
      <span data-testid="notice">{paymentReturn.notice ?? ""}</span>
      <span data-testid="error">{paymentReturn.error ?? ""}</span>
    </div>
  );
}

function renderWithQueryClient(child: React.ReactNode) {
  root?.render(
    <QueryClientProvider client={queryClient}>{child}</QueryClientProvider>,
  );
}

function text(testId: string) {
  return container?.querySelector(`[data-testid="${testId}"]`)?.textContent;
}

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.getQuote.mockReset().mockResolvedValue(quote);
  mocks.createPayment.mockReset().mockResolvedValue(createdPayment);
  mocks.verifyPayment.mockReset();
  mocks.replace.mockReset();
  let idempotencySequence = 0;
  vi.stubGlobal("crypto", {
    randomUUID: () => `idempotency-${++idempotencySequence}`,
  });
  window.Razorpay = class {
    constructor(options: RazorpayOptions) {
      options.modal.ondismiss();
    }

    open() {}

    on() {}
  };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  queryClient.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  container?.remove();
  root = null;
  container = null;
});

describe("provider verification checkout cancellation", () => {
  it("clears a dismissed checkout and uses a fresh idempotency key on retry", async () => {
    await act(async () => {
      renderWithQueryClient(<PaymentFlowHarness />);
    });

    const buttons = container?.querySelectorAll<HTMLButtonElement>("button");
    await act(async () => {
      buttons?.[0]?.click();
    });
    await act(async () => {
      buttons?.[1]?.click();
    });

    expect(text("cancelled")).toBe("true");
    expect(text("busy")).toBe("false");
    expect(text("notice")).toBe("fee.paymentCancelled");
    expect(text("error")).toBe("");
    expect(text("quote")).toBe("false");
    expect(text("payment")).toBe("false");

    await act(async () => {
      buttons?.[0]?.click();
    });
    await act(async () => {
      buttons?.[1]?.click();
    });

    const firstKey = mocks.createPayment.mock.calls[0]?.[1];
    const retryKey = mocks.createPayment.mock.calls[1]?.[1];
    expect(firstKey).toBe("idempotency-1");
    expect(retryKey).toBe("idempotency-2");
    expect(retryKey).not.toBe(firstKey);
    expect(text("cancelled")).toBe("true");
    expect(text("busy")).toBe("false");
  });

  it("handles cancelled provider returns without attempting payment verification", async () => {
    window.history.replaceState(
      {},
      "",
      "/onboarding/individual?provider_payment_return=1&redirect_status=cancelled&payment_intent_client_secret=secret",
    );

    await act(async () => {
      renderWithQueryClient(<PaymentReturnHarness />);
    });

    expect(text("cancelled")).toBe("true");
    expect(text("notice")).toBe("fee.paymentCancelled");
    expect(text("busy")).toBe("false");
    expect(text("error")).toBe("");
    expect(mocks.verifyPayment).not.toHaveBeenCalled();
    expect(mocks.replace).toHaveBeenCalledWith(
      "/onboarding/individual",
      { scroll: false },
    );
  });
});
