// @vitest-environment jsdom

import { act, createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";

const commerce = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  getPolicy: vi.fn(),
}));

vi.mock("@ihp/commerce", () => ({
  commerceGet: commerce.get,
  commercePost: commerce.post,
  getPaymentPolicy: commerce.getPolicy,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key === "connectStripe" ? "Connect Stripe" : key }),
}));

import EnterpriseGatewayConnectionCard from "./EnterpriseGatewayConnectionCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

beforeEach(() => {
  vi.clearAllMocks();
  commerce.get.mockResolvedValue({ enterprise_gateway_selection: true, platform_gateway: "stripe" });
  commerce.getPolicy.mockResolvedValue({ enterprise_gateway_selection: true, platform_gateway: "stripe" });
  commerce.post.mockResolvedValue({ onboarding_url: "https://connect.stripe.test/onboarding" });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  act(() => root.unmount());
  queryClient.clear();
  container.remove();
});

describe("Enterprise gateway connection card", () => {
  it("requires confirmation before starting Stripe onboarding", async () => {
    await act(async () => {
      root.render(createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(EnterpriseGatewayConnectionCard, { effectiveGateway: "stripe", gatewayConfigured: false }),
      ));
      await new Promise((resolve) => setTimeout(resolve, 30));
    });

    const countryField = container.querySelector<HTMLInputElement>('[role="combobox"]');
    await act(async () => countryField?.focus());
    const india = [...container.querySelectorAll('[role="option"]')].find((option) => option.textContent === "India (IN)");
    await act(async () => india?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const connect = [...container.querySelectorAll("button")].find((button) => button.textContent === "Connect Stripe");
    await act(async () => connect?.click());

    const dialog = container.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("stripeConnectConfirmDescription");
    expect(commerce.post).not.toHaveBeenCalled();

    const confirm = [...(dialog?.querySelectorAll("button") ?? [])].find((button) => button.textContent === "stripeConnectConfirm");
    await act(async () => {
      confirm?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(commerce.post).toHaveBeenCalledOnce();
    expect(commerce.post).toHaveBeenCalledWith(
      "/billing/gateway-connections/stripe",
      { country: "IN" },
      { baseUrl: "/api/enterprise-commerce" },
    );
  });

});
