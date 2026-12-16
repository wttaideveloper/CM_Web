import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import {
  listProductOrders,
  getProductOrder,
  normalizeProductOrder,
  updateOrderStatus,
  approveOrderCancellation,
  rejectOrderCancellation,
  approveOrderRefund,
  rejectOrderRefund,
} from "./services/product-order.service.ts";

function mockFetch(handler: (url: string, init?: RequestInit) => unknown) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    calls.push({ url, init });
    const result = handler(url, init);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = original; } };
}

describe("Product Order Service", () => {
  let restoreFetch: (() => void) | null = null;

  afterEach(() => {
    if (restoreFetch) {
      restoreFetch();
      restoreFetch = null;
    }
  });

  it("listProductOrders builds query with enterprise_id, status, search, page, page_size", async () => {
    const { calls, restore } = mockFetch(() => ({ items: [] }));
    restoreFetch = restore;
    await listProductOrders({ enterpriseId: "ent-1", status: "pending", search: "foo bar", page: 2, pageSize: 25 });
    expect(calls.length).toBe(1);
    expect(calls[0].url).toMatch(/\/api\/v1\/cart\/orders/);
    expect(calls[0].url).toMatch(/enterprise_id=ent-1/);
    expect(calls[0].url).toMatch(/status=pending/);
    expect(calls[0].url).toMatch(/search=foo(\+|%20)bar/);
    expect(calls[0].url).toMatch(/page=2/);
    expect(calls[0].url).toMatch(/page_size=25/);
  });

  it("listProductOrders omits 'all' status and empty params", async () => {
    const { calls, restore } = mockFetch(() => ({ items: [] }));
    restoreFetch = restore;
    await listProductOrders({ status: "all" });
    expect(calls.length).toBe(1);
    expect(calls[0].url).not.toMatch(/status=/);
    expect(calls[0].url).not.toMatch(/enterprise_id=/);
    expect(calls[0].url).not.toMatch(/search=/);
  });

  it("listProductOrders returns normalized items array from response", async () => {
    const { restore } = mockFetch(() => ({ items: [{ id: "o1" }] }));
    restoreFetch = restore;
    const result = await listProductOrders({});
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ id: "o1", order_number: "ORD-O1", status: "pending" });
  });

  it("getProductOrder calls GET /api/v1/cart/orders/{id}", async () => {
    const { calls, restore } = mockFetch(() => ({ id: "o1" }));
    restoreFetch = restore;
    await getProductOrder("o1");
    expect(calls.length).toBe(1);
    expect(calls[0].url).toMatch(/\/api\/v1\/cart\/orders\/o1$/);
  });

  it("updateOrderStatus sends PATCH with status payload", async () => {
    const { calls, restore } = mockFetch(() => ({ id: "o1", status: "shipped" }));
    restoreFetch = restore;
    await updateOrderStatus("o1", { status: "shipped", carrier: "BlueDart", tracking_number: "BD123", tracking_url: "https://t", reason: "ok" });
    expect(calls.length).toBe(1);
    expect(calls[0].url).toMatch(/\/api\/v1\/cart\/orders\/o1\/status$/);
    expect(calls[0].init?.method).toBe("PATCH");
    const body = JSON.parse(String(calls[0].init?.body));
    expect(body.status).toBe("shipped");
    expect(body.carrier).toBe("BlueDart");
    expect(body.tracking_number).toBe("BD123");
    expect(body.tracking_url).toBe("https://t");
    expect(body.reason).toBe("ok");
  });

  it("approveOrderCancellation sends POST cancel/decision with action approve", async () => {
    const { calls, restore } = mockFetch(() => ({ id: "o1", status: "cancelled" }));
    restoreFetch = restore;
    await approveOrderCancellation("o1");
    expect(calls.length).toBe(1);
    expect(calls[0].url).toMatch(/\/api\/v1\/cart\/orders\/o1\/cancel\/decision$/);
    expect(calls[0].init?.method).toBe("POST");
    const body = JSON.parse(String(calls[0].init?.body));
    expect(body.action).toBe("approve");
  });

  it("rejectOrderCancellation sends POST cancel/decision with action reject and reason", async () => {
    const { calls, restore } = mockFetch(() => ({ id: "o1" }));
    restoreFetch = restore;
    await rejectOrderCancellation("o1", "Already shipped");
    expect(calls.length).toBe(1);
    expect(calls[0].url).toMatch(/\/api\/v1\/cart\/orders\/o1\/cancel\/decision$/);
    const body = JSON.parse(String(calls[0].init?.body));
    expect(body.action).toBe("reject");
    expect(body.reason).toBe("Already shipped");
  });

  it("approveOrderRefund sends POST refund/approve with action approve", async () => {
    const { calls, restore } = mockFetch(() => ({ id: "o1" }));
    restoreFetch = restore;
    await approveOrderRefund("o1");
    expect(calls.length).toBe(1);
    expect(calls[0].url).toMatch(/\/api\/v1\/cart\/orders\/o1\/refund\/approve$/);
    expect(calls[0].init?.method).toBe("POST");
    const body = JSON.parse(String(calls[0].init?.body));
    expect(body.action).toBe("approve");
  });

  it("rejectOrderRefund sends POST refund/approve with action reject and reason", async () => {
    const { calls, restore } = mockFetch(() => ({ id: "o1" }));
    restoreFetch = restore;
    await rejectOrderRefund("o1", "Not eligible");
    expect(calls.length).toBe(1);
    expect(calls[0].url).toMatch(/\/api\/v1\/cart\/orders\/o1\/refund\/approve$/);
    const body = JSON.parse(String(calls[0].init?.body));
    expect(body.action).toBe("reject");
    expect(body.reason).toBe("Not eligible");
  });

  it("normalizes staff list rows into displayable customer, item and total fields", async () => {
    const { restore } = mockFetch(() => ({
      items: [
        {
          id: "abcdef12-3456-7890-abcd-ef1234567890",
          status: "processing",
          payment_status: "paid",
          total: "125.50",
          currency: "INR",
          created_at: "2026-01-02T03:04:05Z",
          customer: { user_id: "u1", name: "Asha Rao", phone: "+91 90000 00000" },
          item_count: 2,
          items_preview: ["Kettle", "Mug"],
          carrier: "BlueDart",
          tracking_number: "BD123",
          cancellation_requested_at: null,
          city: "Pune",
        },
      ],
    }));
    restoreFetch = restore;

    const { items } = await listProductOrders({});
    expect(items).toHaveLength(1);
    const order = items[0];
    expect(order.customer_name).toBe("Asha Rao");
    expect(order.customer_phone).toBe("+91 90000 00000");
    expect(order.customer_email).toBe("+91 90000 00000");
    expect(order.item_count).toBe(2);
    expect(order.items_preview).toEqual(["Kettle", "Mug"]);
    expect(order.total_amount).toBe(125.5);
    expect(order.total).toBe(125.5);
    expect(order.currency).toBe("INR");
    expect(order.order_number).toBe("ORD-ABCDEF12");
    expect(order.shipping_carrier).toBe("BlueDart");
    expect(order.tracking_number).toBe("BD123");
    expect(order.shipping_address).toEqual({ city: "Pune" });
    expect(order.created_at).toBe("2026-01-02T03:04:05Z");
  });

  it("normalizes detail orders with nested cancellation, carrier and line totals", async () => {
    const { restore } = mockFetch(() => ({
      id: "order-1",
      tenant_id: "tenant-9",
      status: "cancellation_requested",
      total: 80,
      currency: "USD",
      created_at: null,
      shipping_address: {
        full_name: "Ravi Kumar",
        phone: "555-0100",
        line1: "1 Main Street",
        line2: null,
        city: "Austin",
        state: "TX",
        zip: "78701",
        country: "US",
      },
      items: [
        {
          id: "i1",
          product_id: "p1",
          product_name: "Lamp",
          sku: null,
          quantity: 2,
          unit_price: 40,
          line_total: 80,
        },
      ],
      cancellation: {
        requested_at: "2026-02-01T00:00:00Z",
        reason: "Changed mind",
        decision_reason: "Already shipped",
      },
      carrier: "UPS",
      refund_status: "requested",
      refund_amount: "80.00",
      allowed_statuses: ["cancelled"],
    }));
    restoreFetch = restore;

    const order = await getProductOrder("order-1");
    expect(order.enterprise_id).toBe("tenant-9");
    expect(order.customer_name).toBe("Customer");
    expect(order.customer_email).toBe("—");
    expect(order.cancellation?.reason).toBe("Changed mind");
    expect(order.cancellation_reason).toBe("Changed mind");
    expect(order.cancellation_requested_at).toBe("2026-02-01T00:00:00Z");
    expect(order.cancellation_rejection_reason).toBe("Already shipped");
    expect(order.shipping_carrier).toBe("UPS");
    expect(order.shipping_address?.full_name).toBe("Ravi Kumar");
    expect(order.items).toHaveLength(1);
    expect(order.items[0].total_price).toBe(80);
    expect(order.items[0].line_total).toBe(80);
    expect(order.item_count).toBe(1);
    expect(order.refund_status).toBe("requested");
    expect(order.refund_amount).toBe("80.00");
    expect(order.allowed_statuses).toEqual(["cancelled"]);
    expect(order.created_at).toBeNull();
  });

  it("coerces money values to finite numbers and never returns NaN", () => {
    const fromFallback = normalizeProductOrder({ id: "abc", total_amount: "not-a-number", total: 42.5 });
    expect(fromFallback?.total_amount).toBe(42.5);

    const fromString = normalizeProductOrder({ id: "abc", total: "19.99" });
    expect(fromString?.total_amount).toBe(19.99);
    expect(fromString?.total).toBe(19.99);

    const missing = normalizeProductOrder({ id: "abc", total: null });
    expect(missing?.total_amount).toBe(0);

    const item = normalizeProductOrder({
      id: "abc",
      items: [{ id: "i1", product_id: "p1", product_name: "Mug", quantity: 3, unit_price: "5.25" }],
    });
    expect(item?.items[0].total_price).toBe(15.75);
  });

  it("returns null for degenerate payloads and safe defaults for an empty object", () => {
    expect(normalizeProductOrder(null)).toBeNull();
    expect(normalizeProductOrder("nope")).toBeNull();
    expect(normalizeProductOrder([])).toBeNull();

    const empty = normalizeProductOrder({});
    expect(empty).not.toBeNull();
    expect(empty?.id).toBe("");
    expect(empty?.order_number).toBe("ORD-UNKNOWN");
    expect(empty?.status).toBe("pending");
    expect(empty?.currency).toBeNull();
    expect(empty?.total_amount).toBe(0);
    expect(empty?.created_at).toBeNull();
    expect(empty?.items).toEqual([]);
    expect(empty?.cancellation).toBeUndefined();
    expect(empty?.shipping_address).toBeUndefined();
  });

  it("listProductOrders drops entries that are not order objects", async () => {
    const { restore } = mockFetch(() => ({ items: [{ id: "o1" }, null, "invalid"] }));
    restoreFetch = restore;
    const { items } = await listProductOrders({});
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe("o1");
  });
});