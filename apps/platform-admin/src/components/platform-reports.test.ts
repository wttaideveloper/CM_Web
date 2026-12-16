import assert from "node:assert/strict";
import test from "node:test";

test("reports cover all Phase 9 categories and mismatch types", async () => {
  const { defaultReportCategory, reconciliationMismatchTypes, reportCategories, reportCategoryDefinitions, reportCategoryLabels, reportEndpointPaths, reportQueryPolicy } = await import(new URL("./platform-reports.ts", import.meta.url).href);

  assert.equal(reportCategories.length, 8);
  assert.equal(defaultReportCategory, "payments");
  assert.deepEqual(reportQueryPolicy, { retry: false, staleTime: 30_000, refetchOnMount: "always", refetchOnWindowFocus: false });
  assert.deepEqual(reportEndpointPaths, {
    payments: ["/payment-reports/payments"],
    refunds: ["/payment-reports/refunds"],
    currencies: ["/payment-reports/currency"],
    tax: ["/tax/reports"],
    settlements: ["/payment-reports/settlements"],
    "exchange-rates": ["/payment-reports/exchange-rates"],
    reconciliation: ["/payment-reports/reconciliation", "/finance/reconciliation", "/finance/reconciliation/{run_id}"],
    "finance-audit": ["/finance/audit"],
  });
  assert.equal(reportCategoryLabels.reconciliation, "Reconciliation Reports");
  assert.equal(reportCategoryLabels["finance-audit"], "Finance Audit History");
  assert.deepEqual(reconciliationMismatchTypes, ["missing_internal", "missing_gateway", "amount_mismatch", "status_mismatch", "fee_mismatch", "currency_mismatch", "duplicate"]);
  assert.equal(reportCategoryDefinitions.payments.columns[1], "Payment status");
  assert.equal(reportCategoryDefinitions.tax.columns[3], "Tax collected");
  assert.equal(reportCategoryDefinitions["finance-audit"].columns[0], "Administrator");
});

test("report preview data is empty and does not fabricate financial totals", async () => {
  const { reportPreviewRows } = await import(new URL("./platform-reports.ts", import.meta.url).href);

  assert.equal(reportPreviewRows.length, 0);
});

test("reports select the reconciliation tab from the overview drill-down URL", async () => {
  const { reportCategoryFromQuery } = await import(new URL("./platform-reports.ts", import.meta.url).href);
  assert.equal(reportCategoryFromQuery(new URLSearchParams("tab=reconciliation")), "reconciliation");
  assert.equal(reportCategoryFromQuery(new URLSearchParams("tab=unsupported")), "payments");
});

test("report filter mapping sends only parameters supported by each endpoint", async () => {
  const { buildReportParams } = await import(new URL("./platform-reports.ts", import.meta.url).href);
  const filters = { date_from: "2026-10-01", date_to: "2026-10-31", tenant_id: "tenant", status: "processing", currency: "INR", quote: "USD", group_by: "tax_type", entity_type: "payment", entity_id: "id", action: "updated", actor_id: "actor", tax_source: "manual_fallback", provider: "stripe_tax", country: "IN", state: "KA", tax_type: "gst", tax_exempt: "false", reverse_charge: "true" };
  assert.deepEqual(buildReportParams("payments", filters, 2, 25), { date_from: "2026-10-01T00:00:00.000Z", date_to: "2026-10-31T23:59:59.999Z", tenant_id: "tenant", status: "processing", currency: "INR", page: 2, page_size: 25 });
  assert.deepEqual(buildReportParams("refunds", filters, 3, 25), { date_from: "2026-10-01T00:00:00.000Z", date_to: "2026-10-31T23:59:59.999Z", tenant_id: "tenant", status: "processing", page: 3, page_size: 25 });
  assert.deepEqual(buildReportParams("settlements", filters, 1, 25), { date_from: "2026-10-01T00:00:00.000Z", date_to: "2026-10-31T23:59:59.999Z", tenant_id: "tenant", status: "processing", page: 1, page_size: 25 });
  assert.deepEqual(buildReportParams("currencies", filters), { date_from: "2026-10-01T00:00:00.000Z", date_to: "2026-10-31T23:59:59.999Z", tenant_id: "tenant" });
  assert.deepEqual(buildReportParams("exchange-rates", filters), { date_from: "2026-10-01T00:00:00.000Z", date_to: "2026-10-31T23:59:59.999Z", quote: "USD" });
  assert.deepEqual(buildReportParams("tax", filters), { date_from: "2026-10-01T00:00:00.000Z", date_to: "2026-10-31T23:59:59.999Z", tenant_id: "tenant", group_by: "tax_type", tax_source: "manual_fallback", provider: "stripe_tax", country: "IN", state: "KA", tax_type: "gst", tax_exempt: false, reverse_charge: true });
  assert.deepEqual(buildReportParams("finance-audit", filters, 1, 50), { date_from: "2026-10-01T00:00:00.000Z", date_to: "2026-10-31T23:59:59.999Z", tenant_id: "tenant", entity_type: "payment", entity_id: "id", action: "updated", actor_id: "actor", page: 1, page_size: 50 });
  assert.deepEqual(buildReportParams("reconciliation", filters), { date_from: "2026-10-01T00:00:00.000Z", date_to: "2026-10-31T23:59:59.999Z" });
});

test("report exports retain applied filters without page limits and omit unsupported audit exports", async () => {
  const { buildReportExportParams } = await import(new URL("./platform-reports.ts", import.meta.url).href);
  const params = buildReportExportParams("payments", { date_from: "2026-10-01", tenant_id: "tenant-1", status: "failed", currency: "USD" }, "csv");
  assert.equal(params?.toString(), "date_from=2026-10-01T00%3A00%3A00.000Z&tenant_id=tenant-1&status=failed&currency=USD&format=csv");
  assert.equal(buildReportExportParams("finance-audit", {}, "json"), null);
});

test("same-day report date filters include the full UTC day", async () => {
  const { buildReportParams } = await import(new URL("./platform-reports.ts", import.meta.url).href);
  assert.deepEqual(buildReportParams("finance-audit", { date_from: "2026-12-14", date_to: "2026-12-14" }, 1, 50), {
    date_from: "2026-12-14T00:00:00.000Z",
    date_to: "2026-12-14T23:59:59.999Z",
    page: 1,
    page_size: 50,
  });
});

test("exchange-rate reports identify when the service returns only a subset of its total rows", async () => {
  const { getReportTruncation } = await import(new URL("./platform-reports.ts", import.meta.url).href);

  assert.deepEqual(getReportTruncation(8393, 5000), { totalRows: 8393, returnedRows: 5000 });
  assert.equal(getReportTruncation(5000, 5000), null);
});

test("generic report display preserves decimal strings and excludes sensitive fields", async () => {
  const { getSafeReportFields } = await import(new URL("./platform-reports.ts", import.meta.url).href);
  assert.deepEqual(getSafeReportFields({ amount: "100000000000000000.001", total_tax_base: "0.00", status: "processing", api_secret: "must-not-render", customer_email: "private@example.test", item_currency: "INR", charge_currency: "INR", exchange_rate: "1.0000000000", currency: "INR", nested: { private: true } }), [["amount", "100000000000000000.001"], ["total_tax_base", "0.00"], ["status", "processing"], ["item_currency", "INR"], ["charge_currency", "INR"], ["exchange_rate", "1.0000000000"], ["currency", "INR"]]);
});

test("report fields and enum values use user-friendly finance labels", async () => {
  const { formatReportEnumValue, reportFieldLabel } = await import(new URL("./platform-reports.ts", import.meta.url).href);

  assert.equal(reportFieldLabel("tenant_id"), "Enterprise");
  assert.equal(reportFieldLabel("actor_id"), "Administrator ID");
  assert.equal(reportFieldLabel("entity_id"), "Record / reference");
  assert.equal(reportFieldLabel("before_payment_status"), "Previous payment status");
  assert.equal(formatReportEnumValue("action", "Clearing Verified"), "Payment clearing verified");
  assert.equal(formatReportEnumValue("action", "Exchange Rates Refreshed"), "Exchange rates refreshed");
  assert.equal(formatReportEnumValue("actor_role", "System"), "Automated");
  assert.equal(formatReportEnumValue("provider", "stripe_tax"), "Stripe Tax");
  assert.equal(formatReportEnumValue("tax_type", "gst"), "GST");
  assert.equal(formatReportEnumValue("country", "in"), "IN");
  assert.equal(formatReportEnumValue("purchase_type", "cart_order"), "Product order");
  assert.equal(formatReportEnumValue("tax_source", "manual_fallback"), "Manual backup");
});

test("report display permits enterprise names while continuing to exclude customer data", async () => {
  const { getSafeReportFields } = await import(new URL("./platform-reports.ts", import.meta.url).href);

  assert.deepEqual(getSafeReportFields({
    tenant_id: "tenant-1",
    tenant_name: "Example Enterprise",
    enterprise_id: "enterprise-1",
    customer_name: "Private customer",
  }), [
    ["tenant_id", "tenant-1"],
    ["tenant_name", "Example Enterprise"],
    ["enterprise_id", "enterprise-1"],
  ]);
});

test("tax report currency maps are displayed without combining currencies", async () => {
  const { getSafeReportFields } = await import(new URL("./platform-reports.ts", import.meta.url).href);
  assert.deepEqual(getSafeReportFields({
    taxable_amount: { INR: "100.00", USD: "4.00" },
    tax_amount: { INR: "18.00" },
    reverse_charge_taxable: {},
    customer_name: "private",
  }), [
    ["taxable_amount", "100.00 INR · 4.00 USD"],
    ["tax_amount", "18.00 INR"],
    ["reverse_charge_taxable", "—"],
  ]);
});

test("report HTTP error categories distinguish auth, permission, missing, invalid and unavailable", async () => {
  const { reportErrorKey } = await import(new URL("./platform-reports.ts", import.meta.url).href);
  assert.equal(reportErrorKey(401), "sessionExpired");
  assert.equal(reportErrorKey(403), "accessDenied");
  assert.equal(reportErrorKey(404), "notFound");
  assert.equal(reportErrorKey(422), "invalidRequest");
  assert.equal(reportErrorKey(503), "unavailable");
});
