import assert from "node:assert/strict";
import test from "node:test";
import type { CommerceOverview, OverviewBaseTotals } from "@ihp/commerce";
import { getOverviewCurrencyTotals } from "./platform-commerce-overview";

function makeOverview(overrides: Partial<CommerceOverview> = {}): CommerceOverview {
  return {
    base_currency: null,
    mixed_base_currencies: false,
    totals_by_base_currency: [],
    period: {},
    payments: {
      total: 0,
      paid: 0,
      waiting: 0,
      failed: 0,
      under_review: 0,
      closed_unpaid: 0,
      by_status: {},
      base_collected: null,
      base_refunded: null,
      base_net: null,
      success_rate_percent: null,
    },
    refunds: {
      total: 0,
      open: 0,
      completed: 0,
      failed: 0,
      rejected: 0,
      overdue: 0,
      escalated: 0,
      by_status: {},
      base_refunded: null,
      base_open_amount: null,
    },
    tax: { base_collected: null, base_refunded: null, base_net: null },
    settlements: {
      total: 0,
      pending: 0,
      paid: 0,
      failed: 0,
      on_hold: 0,
      by_status: {},
      by_currency: [],
      awaiting_settlement: { payments: 0, base_amount: null },
    },
    needs_attention: {
      payments_under_review: 0,
      payments_needing_reconciliation: 0,
      refunds_overdue: 0,
      refunds_failed: 0,
      settlements_failed: 0,
      settlements_on_hold: 0,
      open_reconciliation_mismatches: 0,
    },
    ...overrides,
  };
}

async function getOverviewHelpers() {
  return import(new URL("./platform-commerce-overview.ts", import.meta.url).href);
}

test("overview query construction sends only supported date and tenant filters", async () => {
  const { buildOverviewQueryParams } = await getOverviewHelpers();
  assert.deepEqual(buildOverviewQueryParams({ from: "2026-01-01", to: "2026-01-31", enterprise: " tenant-7 " }), {
    date_from: "2026-01-01",
    date_to: "2026-01-31",
    tenant_id: "tenant-7",
  });
  const allFilters = { from: "2026-01-01", to: "2026-01-31", enterprise: "tenant-7", status: "failed", currency: "USD", module: "training_order" };
  assert.deepEqual(buildOverviewQueryParams(allFilters), {
    date_from: "2026-01-01",
    date_to: "2026-01-31",
    tenant_id: "tenant-7",
  });
  assert.deepEqual(buildOverviewQueryParams({ from: "", to: "", enterprise: "" }), {});
});

test("overview date validation rejects reversed ranges and allows inclusive or open-ended ranges", async () => {
  const { hasInvalidOverviewDateRange } = await getOverviewHelpers();

  assert.equal(hasInvalidOverviewDateRange({ from: "2026-01-02", to: "2026-01-01" }), true);
  assert.equal(hasInvalidOverviewDateRange({ from: "2026-02-31", to: "2026-03-01" }), true);
  assert.equal(hasInvalidOverviewDateRange({ from: "2026-2-01", to: "2026-03-01" }), true);
  assert.equal(hasInvalidOverviewDateRange({ from: "2024-02-29", to: "2024-03-01" }), false);
  assert.equal(hasInvalidOverviewDateRange({ from: "2023-02-29", to: "2023-03-01" }), true);
  assert.equal(hasInvalidOverviewDateRange({ from: "2026-01-01", to: "2026-01-01" }), false);
  assert.equal(hasInvalidOverviewDateRange({ from: "2026-01-01", to: "2026-01-02" }), false);
  assert.equal(hasInvalidOverviewDateRange({ from: "2026-01-01", to: "" }), false);
  assert.equal(hasInvalidOverviewDateRange({ from: "", to: "2026-01-02" }), false);
});

test("payment count mapping preserves backend zeroes", async () => {
  const { getPaymentPerformanceCount } = await getOverviewHelpers();
  const overview = makeOverview();

  assert.equal(getPaymentPerformanceCount(overview, "paid"), "0");
  assert.equal(getPaymentPerformanceCount(overview, "waiting"), "0");
  assert.equal(getPaymentPerformanceCount(overview, "failed"), "0");
  assert.equal(getPaymentPerformanceCount(makeOverview({ payments: { ...makeOverview().payments, paid: -1 } }), "paid"), null);
  assert.equal(getPaymentPerformanceCount(makeOverview({ payments: { ...makeOverview().payments, waiting: 1.5 } }), "waiting"), null);
});

test("needs-attention summary shows only actionable counts and identifies missing checks", async () => {
  const { getNeedsAttentionSummary } = await getOverviewHelpers();
  const summary = getNeedsAttentionSummary({
    ...makeOverview().needs_attention,
    payments_under_review: 0,
    payments_needing_reconciliation: 1,
    refunds_overdue: 0,
    refunds_failed: 2,
    settlements_failed: 0,
    settlements_on_hold: 0,
    open_reconciliation_mismatches: 0,
  });

  assert.equal(summary.metrics.length, 2);
  assert.equal(summary.hasUnreportedMetrics, false);
  assert.deepEqual(summary.metrics.map((metric: { value: string }) => metric.value), ["1", "2"]);
  assert.deepEqual(summary.metrics.map((metric: { href: string }) => metric.href), [
    "/commerce/transactions?needs_reconciliation=true",
    "/commerce/refunds?status=failed",
  ]);

  const incomplete = getNeedsAttentionSummary({
    ...makeOverview().needs_attention,
    open_reconciliation_mismatches: null,
  });
  assert.deepEqual(incomplete.metrics, []);
  assert.equal(incomplete.hasUnreportedMetrics, true);

  const clear = getNeedsAttentionSummary(makeOverview().needs_attention);
  assert.deepEqual(clear, { metrics: [], hasUnreportedMetrics: false });

  const withTaxIssues = getNeedsAttentionSummary(
    makeOverview().needs_attention,
    { transactionFailures: 1, reversalFailures: 0, blockedCalculations: 8 },
    false,
  );
  assert.equal(withTaxIssues.hasUnreportedMetrics, false);
  assert.deepEqual(withTaxIssues.metrics.map((metric: { labelKey: string; value: string; href: string }) => [metric.labelKey, metric.value, metric.href]), [
    ["taxTransactionFailures", "1", "/commerce/tax"],
    ["taxBlockedCalculations", "8", "/commerce/tax"],
  ]);

  const taxUnavailable = getNeedsAttentionSummary(makeOverview().needs_attention, null, true);
  assert.deepEqual(taxUnavailable, { metrics: [], hasUnreportedMetrics: true });
});

test("commerce drill-down links preserve supported applied filters without overriding issue scope", async () => {
  const { buildCommerceDrilldownHref } = await getOverviewHelpers();
  const filters = { from: "2026-01-01", to: "2026-01-31", enterprise: " tenant-7 ", currency: "usd", module: "training_order", status: "failed" };
  assert.equal(
    buildCommerceDrilldownHref("/commerce/transactions?status=review", filters),
    "/commerce/transactions?status=review&from=2026-01-01&to=2026-01-31&enterprise=tenant-7&currency=USD&purchase_type=training_order",
  );
  assert.equal(
    buildCommerceDrilldownHref("/commerce/transactions?status=succeeded", filters),
    "/commerce/transactions?status=succeeded&from=2026-01-01&to=2026-01-31&enterprise=tenant-7&currency=USD&purchase_type=training_order",
  );
  assert.equal(
    buildCommerceDrilldownHref("/commerce/transactions?needs_reconciliation=true", filters),
    "/commerce/transactions?needs_reconciliation=true&from=2026-01-01&to=2026-01-31&enterprise=tenant-7&currency=USD&purchase_type=training_order&status=failed",
  );
  assert.equal(
    buildCommerceDrilldownHref("/commerce/refunds?overdue=true", filters),
    "/commerce/refunds?overdue=true&from=2026-01-01&to=2026-01-31&tenant_id=tenant-7",
  );
  assert.equal(
    buildCommerceDrilldownHref("/commerce/reports?tab=reconciliation", filters),
    "/commerce/reports?tab=reconciliation&date_from=2026-01-01&date_to=2026-01-31",
  );
  assert.equal(
    buildCommerceDrilldownHref("/commerce/tax", filters),
    "/commerce/tax?date_from=2026-01-01&date_to=2026-01-31&tenant_id=tenant-7",
  );
});

test("payment success rate displays only the backend-provided percentage", async () => {
  const { formatPaymentSuccessRate } = await getOverviewHelpers();
  const overview = makeOverview({
    payments: { ...makeOverview().payments, success_rate_percent: 72.7 },
  });

  assert.equal(formatPaymentSuccessRate(overview.payments.success_rate_percent, "en-US"), "72.7%");
  assert.equal(formatPaymentSuccessRate(72, "en-US"), "72%");
  assert.equal(formatPaymentSuccessRate(makeOverview().payments.success_rate_percent, "en-US"), null);
  assert.equal(formatPaymentSuccessRate(undefined, "en-US"), null);
  assert.equal(formatPaymentSuccessRate(Number.NaN, "en-US"), null);
  assert.equal(formatPaymentSuccessRate(Number.POSITIVE_INFINITY, "en-US"), null);
  assert.equal(formatPaymentSuccessRate(-0.1, "en-US"), null);
  assert.equal(formatPaymentSuccessRate(100.1, "en-US"), null);
});

test("currency totals preserve each mixed-currency group and distinguish unavailable data from zero", () => {
  const totalsByBaseCurrency: OverviewBaseTotals[] = [
    {
      base_currency: "INR", collected: "0.00", refunded: "0.00", net: "0.00",
      completed_refunds: "0.00", open_refunds: "0.00", tax_collected: "0.00",
      tax_refunded: "0.00", tax_net: "0.00", awaiting_settlement: "0.00",
    },
    {
      base_currency: "USD", collected: "12.00", refunded: "2.00", net: "10.00",
      completed_refunds: "2.00", open_refunds: "0.00", tax_collected: "1.20",
      tax_refunded: "0.20", tax_net: "1.00", awaiting_settlement: "5.00",
    },
  ];
  const overview: CommerceOverview = makeOverview({
    base_currency: null,
    mixed_base_currencies: true,
    totals_by_base_currency: totalsByBaseCurrency,
    payments: { ...makeOverview().payments, base_collected: null, base_refunded: null, base_net: null },
    tax: { base_collected: null, base_refunded: null, base_net: null },
    settlements: {
      ...makeOverview().settlements,
      by_currency: [
        { currency: "INR", pending_net: "0.00", paid_net: "12.30" },
        { currency: "USD", pending_net: "0.40", paid_net: "5.67" },
      ],
    },
  });
  assert.equal(overview.payments.base_collected, null);
  assert.equal(overview.tax.base_net, null);
  assert.deepEqual(overview.settlements.by_currency.map(({ currency, pending_net, paid_net }) => [currency, pending_net, paid_net]), [
    ["INR", "0.00", "12.30"],
    ["USD", "0.40", "5.67"],
  ]);

  const result = getOverviewCurrencyTotals(overview);
  assert.equal(result.status, "available");
  if (result.status === "available") {
    assert.deepEqual(result.groups.map(({ base_currency, tax_collected }) => [base_currency, tax_collected]), [
      ["INR", "0.00"],
      ["USD", "1.20"],
    ]);
  }
  assert.deepEqual(getOverviewCurrencyTotals({ ...overview, totals_by_base_currency: [] }), { status: "unavailable", groups: [] });
});

async function getRecentHelpers() {
  return import(new URL("./platform-commerce-recent.ts", import.meta.url).href);
}

test("recent transactions params reuse the applied overview filters and cap at five rows", async () => {
  const { buildRecentTransactionsParams } = await getRecentHelpers();
  assert.deepEqual(
    buildRecentTransactionsParams(
      { date_from: "2026-01-01", date_to: "2026-01-31", tenant_id: "tenant-7" },
      { status: "failed", currency: " inr ", module: "training_order" },
    ),
    { date_from: "2026-01-01", date_to: "2026-01-31", tenant_id: "tenant-7", status: "failed", currency: "INR", purchase_type: "training_order", page: 1, page_size: 5 },
  );
  assert.deepEqual(buildRecentTransactionsParams({}), { page: 1, page_size: 5 });
});

test("recent transactions rows keep exact decimal strings and resolved references", async () => {
  const { buildRecentTransactionRows } = await getRecentHelpers();
  const rows = buildRecentTransactionRows([
    {
      id: "pay-1",
      status: "succeeded",
      status_label: "Succeeded",
      purchase_type: "training",
      tenant_id: "tenant-7",
      customer_name: "Asha Rao",
      total_amount: "19.99",
      item_currency: "USD",
      created_at: "2026-01-15T10:00:00Z",
    },
    {
      id: "pay-2",
      status: "failed",
      customer_email: "buyer@example.com",
      total_amount: "0.10",
      item_currency: "INR",
    },
  ]);

  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.amount, "19.99");
  assert.equal(rows[0]?.currency, "USD");
  assert.equal(rows[0]?.customer, "Asha Rao");
  assert.equal(rows[0]?.enterprise, "tenant-7");
  assert.equal(rows[0]?.module, "Training");
  assert.equal(rows[0]?.href, "/commerce/transactions?id=pay-1");
  assert.equal(rows[1]?.amount, "0.10");
  assert.equal(rows[1]?.customer, "Not supplied");
  assert.equal(rows[1]?.customerEmail, "buyer@example.com");
  assert.equal(rows[1]?.enterprise, "Not supplied");
  assert.equal(rows[1]?.statusLabel, "Failed");
});

test("recent transactions state distinguishes loading, error and empty previews", async () => {
  const { getRecentTransactionsState, isRecentTransactionsEmpty } = await getRecentHelpers();
  assert.equal(getRecentTransactionsState(true, false), "loading");
  assert.equal(getRecentTransactionsState(false, true), "error");
  assert.equal(getRecentTransactionsState(false, false), "ready");
  assert.equal(isRecentTransactionsEmpty("ready", 0), true);
  assert.equal(isRecentTransactionsEmpty("ready", 3), false);
  assert.equal(isRecentTransactionsEmpty("error", 0), false);
});

test("recent transaction status labels are localized for known statuses and preserve future status fallback", async () => {
  const { getRecentTransactionStatusLabelKey } = await getRecentHelpers();
  assert.equal(getRecentTransactionStatusLabelKey("succeeded"), "succeeded");
  assert.equal(getRecentTransactionStatusLabelKey("pending"), "processing");
  assert.equal(getRecentTransactionStatusLabelKey("failed"), "failed");
  assert.equal(getRecentTransactionStatusLabelKey("expired"), "expired");
  assert.equal(getRecentTransactionStatusLabelKey("on_hold"), "onHold");
  assert.equal(getRecentTransactionStatusLabelKey("refunded"), "refunded");
  assert.equal(getRecentTransactionStatusLabelKey("future_status"), null);
});
