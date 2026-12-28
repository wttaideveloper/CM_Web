// @vitest-environment jsdom

import { act, createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

const commerceMocks = vi.hoisted(() => ({
  list: vi.fn(),
  getSettlement: vi.fn(),
  post: vi.fn(),
}));

vi.mock("@ihp/commerce", () => ({
  CommerceApiError: class CommerceApiError extends Error {},
  listPayoutAttempts: commerceMocks.list,
  reconcilePayoutAttempt: commerceMocks.post,
  retryPayoutAttempt: commerceMocks.post,
  getSettlement: commerceMocks.getSettlement,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        "commerceSettlements.payoutAttemptsTitle": "Payout attempts",
        "commerceSettlements.payoutAttemptsDescription": "Review payout attempts.",
        "commerceSettlements.payoutAttemptsCaption": "Backend payout attempts",
        "commerceSettlements.loadingPayoutAttempts": "Loading payout attempts...",
        "commerceSettlements.payoutAttemptsUnavailable": "Payout attempts could not be loaded.",
        "commerceSettlements.noPayoutAttempts": "No payout attempts found.",
        "commerceSettlements.payoutAttemptsPageStatus": "Showing {{start}}–{{end}} of {{total}} payout attempts.",
        "commerceSettlements.previous": "Previous",
        "commerceSettlements.next": "Next",
        "commerceSettlements.payoutStatusOnHold": "On hold",
        "commerceSettlements.payoutStatusUnknown": "Outcome unknown",
        "commerceSettlements.payoutStatusTransferred": "Transferred",
        "commerceSettlements.notSupplied": "Not supplied",
        "commerceSettlements.transferReference": "Transfer reference",
        "commerceSettlements.transferReferencePlaceholder": "e.g. tr_abc123",
        "commerceSettlements.transferReferenceHelp": "Required format: tr_ followed by letters or numbers.",
        "commerceSettlements.retry": "Retry",
        "commerceSettlements.retrying": "Retrying...",
        "commerceSettlements.id": "Payout attempt ID",
        "commerceSettlements.payoutAttemptId": "Payout attempt ID",
        "commerceSettlements.settlementId": "Settlement ID",
        "commerceSettlements.provider": "Provider",
        "commerceSettlements.statusLabel": "Status",
        "commerceSettlements.reference": "Reference",
        "commerceSettlements.createdAt": "Created",
        "commerceSettlements.actions": "Actions",
        "commerceSettlements.reconcile": "Reconcile",
        "commerceSettlements.retryPayout": "Retry payout",
        "commerceSettlements.retryPayoutSettlementNotProcessing": "The linked settlement is no longer processing; this attempt cannot be retried.",
        "commerceSettlements.cancel": "Cancel",
        "commerceSettlements.confirmReconcileTitle": "Confirm payout reconciliation",
        "commerceSettlements.confirmRetryTitle": "Retry this payout?",
        "commerceSettlements.confirmRetry": "Confirm retry",
      };
      return translations[key] ?? key;
    },
  }),
}));

import PlatformPayoutAttemptsPanel from "./PlatformPayoutAttemptsPanel";

it("shows readable payout data and retries a failed load", async () => {
  commerceMocks.list
    .mockRejectedValueOnce(new Error("Temporary request failure"))
    .mockResolvedValueOnce({ items: [{
      id: "c104a6e2-a8db-4b0d-9f2d-c23c9cce6b21",
      settlement_id: "settlement-1",
      provider: "stripe",
      status: "on_hold",
      gateway_reference: "tr_abc123",
      created_at: "2026-12-08T08:34:55.417148",
    }], total: 1 });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(PlatformPayoutAttemptsPanel),
    )));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(container.textContent).toContain("Temporary request failure");

    const retryButton = [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "Retry");
    if (!retryButton) throw new Error("Payout attempts retry button was not rendered.");
    await act(async () => {
      retryButton.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const display = container.textContent ?? "";
    expect(display).toContain("c104a6e2…6b21");
    expect(display).not.toContain("c104a6e2-a8db-4b0d-9f2d-c23c9cce6b21");
    expect(display).toContain("On hold");
    expect(display).toContain("tr_abc123");
    expect(display).not.toContain("2026-12-08T");
    expect(display).not.toContain("Retry payout");
    expect(commerceMocks.list).toHaveBeenCalledTimes(2);
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});

it("offers retries only for recent unknown or submitting payout attempts", async () => {
  commerceMocks.list.mockReset().mockResolvedValue({ items: [
    { id: "attempt-recent", settlement_id: "settlement-recent", provider: "stripe", status: "unknown", gateway_reference: null, created_at: new Date().toISOString() },
    { id: "attempt-old", settlement_id: "settlement-old", provider: "stripe", status: "submitting", gateway_reference: null, created_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString() },
    { id: "attempt-transferred", settlement_id: "settlement-transferred", provider: "stripe", status: "transferred", gateway_reference: "tr_abc", created_at: new Date().toISOString() },
  ], total: 3 });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(PlatformPayoutAttemptsPanel),
    )));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect([...container.querySelectorAll("button")].filter((button) => button.textContent === "Retry payout")).toHaveLength(1);
    expect(container.textContent).toContain("Transferred");
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});

it("checks parent settlement state before retrying an ambiguous transfer", async () => {
  commerceMocks.list.mockReset().mockResolvedValue({ items: [{
    id: "attempt-1",
    settlement_id: "settlement-1",
    provider: "stripe",
    status: "unknown",
    gateway_reference: null,
    created_at: new Date().toISOString(),
  }], total: 1 });
  commerceMocks.getSettlement.mockReset().mockResolvedValue({ status: "paid" });
  commerceMocks.post.mockReset();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(PlatformPayoutAttemptsPanel),
    )));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    const retryButton = [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "Retry payout");
    if (!retryButton) throw new Error("Eligible payout retry action was not rendered.");
    await act(async () => retryButton.click());
    const dialog = container.querySelector('[role="alertdialog"]');
    if (!dialog) throw new Error("Retry confirmation dialog was not rendered.");
    const confirmButton = [...dialog.querySelectorAll("button")]
      .find((button) => button.textContent === "Confirm retry");
    if (!confirmButton) throw new Error("Retry confirmation action was not rendered.");
    await act(async () => {
      confirmButton.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(commerceMocks.getSettlement).toHaveBeenCalledWith("settlement-1", expect.anything());
    expect(commerceMocks.post).not.toHaveBeenCalled();
    expect(container.textContent).toContain("The linked settlement is no longer processing");
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});

it("paginates payout attempts with the backend offset and limit query", async () => {
  commerceMocks.list.mockReset()
    .mockResolvedValueOnce({
      items: Array.from({ length: 50 }, (_, index) => ({
        id: `attempt-${index}`,
        settlement_id: `settlement-${index}`,
        provider: "stripe",
        status: "transferred",
        gateway_reference: null,
        created_at: new Date().toISOString(),
      })),
      total: 51,
    })
    .mockResolvedValueOnce({
      items: [{
        id: "attempt-50",
        settlement_id: "settlement-50",
        provider: "stripe",
        status: "transferred",
        gateway_reference: null,
        created_at: new Date().toISOString(),
      }],
      total: 51,
    });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  try {
    await act(async () => root.render(createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(PlatformPayoutAttemptsPanel),
    )));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    const next = [...container.querySelectorAll("button")].find((button) => button.textContent === "Next");
    if (!next) throw new Error("Next payout-attempt page button was not rendered.");
    await act(async () => {
      next.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

    expect(commerceMocks.list).toHaveBeenNthCalledWith(2, { offset: 50, limit: 50 }, expect.anything());
    expect(container.textContent).toContain("attempt-50");
  } finally {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
  }
});
