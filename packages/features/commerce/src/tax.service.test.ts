import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createTaxRule,
  deleteTaxRule,
  getMerchantTaxProfile,
  getTaxClasses,
  getTaxClassCatalog,
  getTaxExemptionsList,
  getTaxHistory,
  getTaxProviderConfig,
  getTaxProviderLogs,
  getTaxRuleHistory,
  getTaxRulesList,
  reviewTaxExemption,
  testTaxCalculation,
  updateMerchantTaxProfile,
  updateTaxProviderConfig,
  updateTaxRule,
} from "./tax.service";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("tax.service", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normalizes the exact tax-class catalog envelope and preserves the checkout requirement", async () => {
    vi.stubGlobal("fetch", async () => jsonResponse({
      items: [
        {
          tax_class: "standard_product",
          label: "Standard Product",
          stripe_tax_code: "txcd_99999999",
          stripe_tax_code_name: "General Tangible Goods",
          code_confirmed: true,
          needs_confirmation: false,
          note: "Confirmed tax category",
          zero_tax: false,
          default_for: ["product"],
        },
      ],
      require_tax_class: true,
    }));
    const catalog = await getTaxClassCatalog({ baseUrl: "/api/v1" });
    expect(catalog.require_tax_class).toBe(true);
    expect(catalog.items).toEqual([{
        code: "standard_product",
        name: "Standard Product",
        tax_class: "standard_product",
        label: "Standard Product",
        stripe_tax_code: "txcd_99999999",
        stripe_tax_code_name: "General Tangible Goods",
        code_confirmed: true,
        needs_confirmation: false,
        note: "Confirmed tax category",
        zero_tax: false,
        default_for: ["product"],
        stripe_code: "txcd_99999999",
        default_modules: ["product"],
      }]);
    expect(await getTaxClasses({ baseUrl: "/api/v1" })).toEqual(catalog.items);
  });

  it("rejects malformed tax-class catalog responses instead of silently showing an empty list", async () => {
    vi.stubGlobal("fetch", async () => jsonResponse([{ code: "standard_product", name: "Standard product" }]));
    await expect(getTaxClassCatalog({ baseUrl: "/api/v1" })).rejects.toThrow("invalid response");
  });

  it("reads and updates tax provider config", async () => {
    let updateBody: Record<string, unknown> | null = null;
    vi.stubGlobal("fetch", async (_url, init) => {
      if (init?.method === "PUT") {
        updateBody = JSON.parse(String(init.body)) as Record<string, unknown>;
        return jsonResponse({ provider: "stripe_tax", mode: "test", fallback_policy: "manual_fallback", registration_country: "US", registration_postal_code: "94105", registrations: [{ country: "US", state: "CA" }] });
      }
      return jsonResponse({ provider: "manual", mode: "test", fallback_policy: "block_checkout", registrations: [] });
    });

    const initial = await getTaxProviderConfig({ baseUrl: "/api/v1" });
    expect(initial.provider).toBe("manual");
    expect(initial.fallback_policy).toBe("block_checkout");

    const updated = await updateTaxProviderConfig({ provider: "stripe_tax", fallback_policy: "manual_fallback", registration_country: "US", registration_postal_code: "94105", registrations: [{ country: "US", state: "CA" }] }, { baseUrl: "/api/v1" });
    expect(updated.provider).toBe("stripe_tax");
    expect(updated.fallback_policy).toBe("manual_fallback");
    expect(updated.registrations).toEqual([{ country: "US", state: "CA" }]);
    expect(updated.registration_postal_code).toBe("94105");
    expect(updateBody?.registration_postal_code).toBe("94105");
  });

  it("handles stripe_tax success, stripe_not_collecting warnings, and manual fallback in testTaxCalculation", async () => {
    vi.stubGlobal("fetch", async (_url, init) => {
      const req = JSON.parse(String(init?.body ?? "{}")) as { country?: string };
      if (req.country === "US") {
        return jsonResponse({
          tax_source: "third_party",
          provider: "stripe_tax",
          subtotal: "100.00",
          tax_total: "8.25",
          grand_total: "108.25",
          warnings: [],
          tax_lines: [{
            tax_type: "SALES_TAX",
            name: "CA State Tax",
            rate: "8.25",
            taxable_amount: "100.00",
            amount: "8.25",
            jurisdiction: { country: "US", state: "CA", level: "state" },
          }],
        });
      }
      return jsonResponse({
        tax_source: "manual_fallback",
        provider: "manual",
        subtotal: "100.00",
        tax_total: "0.00",
        grand_total: "100.00",
        warnings: ["stripe_not_collecting_in_jurisdiction"],
        tax_lines: [],
      });
    });

    const stripeOk = await testTaxCalculation({ amount: "100.00", currency: "USD", country: "US", state: "CA" }, { baseUrl: "/api/v1" });
    expect(stripeOk.tax_source).toBe("third_party");
    expect(stripeOk.tax_total).toBe("8.25");
    expect(stripeOk.grand_total).toBe("108.25");

    const fallback = await testTaxCalculation({ amount: "100.00", currency: "INR", country: "IN", state: "KA" }, { baseUrl: "/api/v1" });
    expect(fallback.tax_source).toBe("manual_fallback");
    expect(fallback.warnings).toContain("stripe_not_collecting_in_jurisdiction");
  });

  it("unwraps rules, exemptions, and provider logs envelopes and executes CRUD/review", async () => {
    let taxHistoryRequest = "";
    vi.stubGlobal("fetch", async (url, init) => {
      const target = String(url);
      if (target.endsWith("/tax/rules") && (!init?.method || init.method === "GET")) {
        return jsonResponse({ rules: [{ id: "rule-1", tax_type: "GST", name: "India GST", country: "IN", rate: "18.00" }] });
      }
      if (target.endsWith("/tax/rules") && init?.method === "POST") {
        return jsonResponse({ id: "rule-2", rate: "18.00" }, 201);
      }
      if (target.endsWith("/tax/rules/rule-2/versions") && init?.method === "GET") {
        return jsonResponse({ items: [{ id: "rule-2", version: 1 }], total: 1 });
      }
      if (target.includes("/tax/history") && init?.method === "GET") {
        taxHistoryRequest = target;
        return jsonResponse({ items: [{ id: "tax-1", tax_amount: "1.25", tax_source: "manual", provider: "manual" }], total: 1, page: 1, page_size: 20 });
      }
      if (target.includes("/tax/rules/rule-2") && init?.method === "PUT") {
        return jsonResponse({ id: "rule-2", applies_to: "product" });
      }
      if (target.includes("/tax/rules/rule-2") && init?.method === "DELETE") {
        return jsonResponse({ deleted: true });
      }
      if (target.endsWith("/tax/exemptions")) {
        return jsonResponse({ exemptions: [{ id: "ex-1", status: "pending", country: "IN" }] });
      }
      if (target.includes("/tax/exemptions/ex-1") && init?.method === "PATCH") {
        return jsonResponse({ id: "ex-1", status: "validated" });
      }
      if (target.endsWith("/tax/provider-logs")) {
        return jsonResponse({ items: [{ id: "log-1", provider: "stripe_tax", event: "fallback_used", created_at: "2026-01-01T00:00:00Z" }], total: 1, page: 1, page_size: 20 });
      }
      return jsonResponse({});
    });

    expect(await getTaxRulesList({ baseUrl: "/api/v1" })).toHaveLength(1);
    expect(await createTaxRule({ tax_type: "gst", name: "GST 18", country: "IN", rate: "18.00" }, { baseUrl: "/api/v1" })).toEqual({ id: "rule-2", rate: "18.00" });
    expect(await updateTaxRule("rule-2", { applies_to: "product" }, { baseUrl: "/api/v1" })).toEqual({ id: "rule-2", applies_to: "product" });
    expect(await deleteTaxRule("rule-2", { baseUrl: "/api/v1" })).toEqual({ deleted: true });
    expect((await getTaxRuleHistory("rule-2", { baseUrl: "/api/v1" })).items).toHaveLength(1);
    const taxHistory = await getTaxHistory({ tax_source: "manual", provider: "manual", tax_exempt: false, reverse_charge: true }, { baseUrl: "/api/v1" });
    expect(taxHistory.items[0]?.tax_amount).toBe("1.25");
    expect(taxHistory.items[0]?.tax_source).toBe("manual");
    const taxHistoryQuery = new URL(taxHistoryRequest, "https://example.test").searchParams;
    expect(taxHistoryQuery.get("tax_source")).toBe("manual");
    expect(taxHistoryQuery.get("provider")).toBe("manual");
    expect(taxHistoryQuery.get("tax_exempt")).toBe("false");
    expect(taxHistoryQuery.get("reverse_charge")).toBe("true");
    expect(await getTaxExemptionsList({ baseUrl: "/api/v1" })).toHaveLength(1);
    expect(await reviewTaxExemption("ex-1", { action: "approve", note: "Verified" }, { baseUrl: "/api/v1" })).toEqual({ id: "ex-1", status: "validated" });
    expect((await getTaxProviderLogs({}, { baseUrl: "/api/v1" })).items).toHaveLength(1);
  });

  it("reads and updates merchant tax profile", async () => {
    vi.stubGlobal("fetch", async (_url, init) => {
      if (init?.method === "PUT") {
        return jsonResponse({ country: "IN", state: "KA", tax_id: "29ABCDE1234F1Z5", tax_id_type: "gstin" });
      }
      return jsonResponse({ country: "IN", state: "TN", tax_id: null, tax_id_type: null });
    });

    const profile = await getMerchantTaxProfile({ baseUrl: "/api/v1" });
    expect(profile.country).toBe("IN");

    const updated = await updateMerchantTaxProfile({ country: "IN", state: "KA", tax_id: "29ABCDE1234F1Z5", tax_id_type: "gstin" }, { baseUrl: "/api/v1" });
    expect(updated.tax_id_type).toBe("gstin");
  });

  it("accepts an empty 204 response when a tax rule is deactivated", async () => {
    vi.stubGlobal("fetch", async (_url, init) => new Response(null, { status: init?.method === "DELETE" ? 204 : 404 }));
    expect(await deleteTaxRule("rule-2", { baseUrl: "/api/v1" })).toBeNull();
  });
});
