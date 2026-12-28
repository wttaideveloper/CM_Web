/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  loadStripe: vi.fn(),
  translate: (key: string) => key,
}));

vi.mock("@stripe/stripe-js", () => ({
  loadStripe: mocks.loadStripe,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: mocks.translate, tShell: mocks.translate }),
}));

import { StripeVerificationPayment } from "./StripeVerificationPayment";

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.loadStripe.mockReset();
  vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_build_time_must_not_be_used");
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  vi.unstubAllEnvs();
  root = null;
  container = null;
});

describe("StripeVerificationPayment", () => {
  it("uses only the backend publishable key", async () => {
    const mount = vi.fn();
    const unmount = vi.fn();
    const confirmPayment = vi.fn();
    mocks.loadStripe.mockResolvedValue({
      elements: () => ({
        create: () => ({ mount, unmount }),
      }),
      confirmPayment,
    });

    await act(async () => {
      root?.render(
        <StripeVerificationPayment
          clientSecret="pi_secret"
          publishableKey="pk_dynamic_live"
          onConfirmed={async () => undefined}
        />,
      );
    });

    expect(mocks.loadStripe).toHaveBeenCalledWith("pk_dynamic_live");
    expect(mocks.loadStripe).not.toHaveBeenCalledWith("pk_build_time_must_not_be_used");
  }, 10000);

  it("shows a clear missing-key error without using build-time environment key", async () => {
    await act(async () => {
      root?.render(
        <StripeVerificationPayment
          clientSecret="pi_secret"
          publishableKey={null}
          onConfirmed={async () => undefined}
        />,
      );
    });

    expect(container?.textContent).toContain("paymentFlow.stripePublishableKeyMissing");
    expect(mocks.loadStripe).not.toHaveBeenCalled();
  });
});
