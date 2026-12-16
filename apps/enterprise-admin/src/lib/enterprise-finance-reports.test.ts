import assert from "node:assert/strict";
import test from "node:test";

import { buildEnterpriseFinanceReportExportParams, buildEnterpriseFinanceReportParams, enterpriseFinanceReportQueryKey, getEnterpriseReportFields, parseEnterpriseFinanceReport, parseEnterpriseFinanceReportForTenant } from "./enterprise-finance-reports.ts";

test("report request builders pass supported filters and omit tenant and export parameters", () => {
  assert.deepEqual(buildEnterpriseFinanceReportParams("payments", { date_from: "2026-01-01", status: "succeeded", currency: "INR" }, 2), {
    date_from: "2026-01-01", date_to: undefined, status: "succeeded", currency: "INR", page: 2, page_size: 25,
  });
  assert.deepEqual(buildEnterpriseFinanceReportParams("currency", { date_to: "2026-01-31" }), { date_from: undefined, date_to: "2026-01-31" });
  assert.deepEqual(buildEnterpriseFinanceReportParams("tax", { group_by: "country" }), { date_from: undefined, date_to: undefined, group_by: "country" });
  assert.deepEqual(buildEnterpriseFinanceReportParams("tax", {
    tax_source: "manual_fallback",
    provider: "stripe_tax",
    country: "IN",
    state: "KA",
    tax_type: "gst",
    tax_exempt: "false",
    reverse_charge: "true",
  }), {
    date_from: undefined,
    date_to: undefined,
    tax_source: "manual_fallback",
    provider: "stripe_tax",
    country: "IN",
    state: "KA",
    tax_type: "gst",
    tax_exempt: false,
    reverse_charge: true,
  });
  for (const category of ["payments", "refunds", "settlements", "currency", "tax"] as const) {
    const params = buildEnterpriseFinanceReportParams(category, { date_from: "2026-01-01" }, 1);
    assert.equal("tenant_id" in params, false);
    assert.equal("format" in params, false);
  }
});

test("report exports retain safe applied filters without pagination or tenant overrides", () => {
  const params = buildEnterpriseFinanceReportExportParams("payments", { date_from: "2026-01-01", status: "failed", currency: "USD" }, "csv");
  assert.equal(params.toString(), "date_from=2026-01-01&status=failed&currency=USD&format=csv");
  assert.equal(params.has("page"), false);
  assert.equal(params.has("page_size"), false);
  assert.equal(params.has("tenant_id"), false);
});

test("report parsers retain backend decimal strings and distinguish valid zero results", () => {
  const payments = parseEnterpriseFinanceReport("payments", {
    base_currency: "INR", rows: [], total_rows: 0, page: 1, page_size: 25,
    totals: { paid_count: 0, base_collected: "0.00", amount: "12345678901234567890.123456" },
  });
  assert.equal(payments.total_rows, 0);
  assert.equal(payments.totals?.base_collected, "0.00");
  assert.equal(payments.totals?.amount, "12345678901234567890.123456");
  assert.equal(parseEnterpriseFinanceReport("currency", { base_currency: "INR", rows: [], totals: { INR: "0.00" } }).rows.length, 0);
  assert.equal(parseEnterpriseFinanceReport("tax", { group_by: "country", base_currency: "INR", rows: [], total_tax_base: "0.00" }).total_tax_base, "0.00");
});

test("report parsers accept mixed-currency totals grouped by stored currency", () => {
  const payments = parseEnterpriseFinanceReport("payments", {
    base_currency: null,
    mixed_base_currencies: true,
    totals_by_base_currency: [{ base_currency: "INR", paid: 2, base_collected: "200.00" }],
    rows: [{ base_currency: "INR", base_total: "100.00" }],
    total_rows: 1,
    page: 1,
    page_size: 25,
    totals: { paid: 2, base_collected: null },
  });
  assert.equal(payments.mixed_base_currencies, true);
  assert.equal(payments.base_currency, null);
  assert.equal(payments.totals_by_base_currency?.[0]?.base_currency, "INR");

  const currency = parseEnterpriseFinanceReport("currency", {
    base_currency: null,
    mixed_base_currencies: true,
    totals_by_base_currency: [{ base_currency: "USD", payments: 1, base_total: "12.00" }],
    rows: [{ currency: "USD", base_currency: "USD", base_total: "12.00" }],
    totals: { payments: 1, base_total: null },
  });
  assert.equal(currency.rows[0]?.base_currency, "USD");
  assert.equal(currency.totals_by_base_currency?.[0]?.base_currency, "USD");

  const tax = parseEnterpriseFinanceReport("tax", {
    group_by: "country",
    base_currency: null,
    mixed_base_currencies: true,
    totals_by_base_currency: [{ base_currency: "INR", total_tax_base: "18.00" }],
    rows: [{ country: "IN", base_currency: "INR", tax_amount_base: "18.00" }],
    total_tax_base: null,
  });
  assert.equal(tax.total_tax_base, null);
  assert.equal(tax.totals_by_base_currency?.[0]?.total_tax_base, "18.00");
});

test("malformed report response envelopes fail instead of becoming empty or zero totals", () => {
  assert.throws(() => parseEnterpriseFinanceReport("payments", { rows: [], total_rows: 0 }), /invalid paginated response/i);
  assert.throws(() => parseEnterpriseFinanceReport("currency", { rows: [] }), /invalid response/i);
  assert.throws(() => parseEnterpriseFinanceReport("tax", { base_currency: "INR", rows: [], total_tax_base: 0, group_by: "country" }), /invalid response/i);
});

test("report cache keys isolate accounts and both tenant and enterprise identities", () => {
  const key = enterpriseFinanceReportQueryKey("account-a", "tenant-a", "enterprise-a", "payments", { page: 1 });
  assert.notDeepEqual(key, enterpriseFinanceReportQueryKey("account-b", "tenant-a", "enterprise-a", "payments", { page: 1 }));
  assert.notDeepEqual(key, enterpriseFinanceReportQueryKey("account-a", "tenant-b", "enterprise-a", "payments", { page: 1 }));
  assert.notDeepEqual(key, enterpriseFinanceReportQueryKey("account-a", "tenant-a", "enterprise-b", "payments", { page: 1 }));
});

test("report response tenant IDs are checked when present and omitted IDs rely on backend scoping", () => {
  const valid = { base_currency: "INR", rows: [{ tenant_id: "tenant-a", amount: "10.00" }], total_rows: 1, page: 1, page_size: 25, totals: { tenant_id: "tenant-a", amount: "10.00" } };
  assert.equal(parseEnterpriseFinanceReportForTenant("payments", valid, "tenant-a").rows.length, 1);
  assert.throws(() => parseEnterpriseFinanceReportForTenant("payments", { ...valid, rows: [{ tenant_id: "tenant-b" }] }, "tenant-a"), /tenant scope/);
  assert.throws(() => parseEnterpriseFinanceReportForTenant("currency", { tenant_id: "tenant-b", base_currency: "INR", rows: [], totals: {} }, "tenant-a"), /tenant scope/);
  assert.equal(parseEnterpriseFinanceReportForTenant("currency", { base_currency: "INR", rows: [], totals: {} }, "tenant-a").rows.length, 0);
});

test("report row allowlists display relevant exact scalar values and exclude private fields", () => {
  assert.deepEqual(getEnterpriseReportFields("payments", {
    item_currency: "INR",
    item_total: "599.00",
    charge_currency: "INR",
    charge_subtotal: "599.00",
    charge_tax: "0.00",
    charge_total: "599.00",
    exchange_rate: "1.0000000000",
    base_currency: "USD",
    base_total: "6.48",
    gateway_fee: "0.55",
    refunded_amount: "0.00",
    customer_email: "private@example.test",
  }), [
    ["item_currency", "INR"],
    ["item_total", "599.00"],
    ["charge_currency", "INR"],
    ["charge_subtotal", "599.00"],
    ["charge_tax", "0.00"],
    ["charge_total", "599.00"],
    ["exchange_rate", "1.0000000000"],
    ["base_currency", "USD"],
    ["base_total", "6.48"],
    ["gateway_fee", "0.55"],
    ["refunded_amount", "0.00"],
  ]);
  const fields = getEnterpriseReportFields("tax", { country: "IN", tax_amount: "10.25", customer_name: "private", notes: "private" });
  assert.deepEqual(fields, [["country", "IN"], ["tax_amount", "10.25"]]);
  const payments = getEnterpriseReportFields("payments", { paid_count: 0, base_collected: "0.00", base_total: "10.00", base_currency: "INR", payment_id: "p-1", customer_email: "private" });
  assert.deepEqual(payments, [["paid_count", "0"], ["base_collected", "0.00"], ["base_total", "10.00"], ["base_currency", "INR"], ["payment_id", "p-1"]]);
  assert.deepEqual(getEnterpriseReportFields("refunds", { refund_id: "r-1", base_currency: "INR", base_amount: "10.00" }), [["refund_id", "r-1"], ["base_currency", "INR"], ["base_amount", "10.00"]]);
  assert.deepEqual(getEnterpriseReportFields("currency", { currency: "USD", base_currency: "INR", base_total: "800.00" }), [["currency", "USD"], ["base_currency", "INR"], ["base_total", "800.00"]]);
  assert.deepEqual(getEnterpriseReportFields("tax", { base_currency: "INR", tax_amount_base: "18.00" }), [["base_currency", "INR"], ["tax_amount_base", "18.00"]]);
});

test("tax report currency maps remain separated and retain backend decimal strings", () => {
  assert.deepEqual(getEnterpriseReportFields("tax", {
    taxable_amount: { INR: "100000000000000000.001", USD: "4.00" },
    tax_amount: { INR: "18.00" },
    reverse_charge_taxable: {},
    exempt_taxable: { USD: "2.00" },
  }), [
    ["taxable_amount", "100000000000000000.001 INR · 4.00 USD"],
    ["tax_amount", "18.00 INR"],
    ["reverse_charge_taxable", "—"],
    ["exempt_taxable", "2.00 USD"],
  ]);
});
