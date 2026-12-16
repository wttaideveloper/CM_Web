import assert from "node:assert/strict";
import test from "node:test";

import { createCoupon, deleteCoupon, getCoupon, listCouponRedemptions, listCoupons, updateCoupon } from "./coupons.service.ts";
import type { CouponCreatePayload } from "./coupons.types.ts";

const COUPON_ID = "46fcd847-ee32-4f75-bbc8-a3cbb9d6a174";
const BASE_URL = "/api/enterprise-commerce";

test("coupon reads encode ids and send documented filters", async () => {
  const requests: string[] = [];
  const fetcher = async (input: RequestInfo | URL) => {
    requests.push(String(input));
    return Response.json({ items: [], total: 0, page: 2, page_size: 20 });
  };
  await listCoupons({ search: "spring sale", state: "active", page: 2, page_size: 20 }, { baseUrl: BASE_URL, fetcher });
  await getCoupon(COUPON_ID, { baseUrl: BASE_URL, fetcher });
  await listCouponRedemptions(COUPON_ID, { page: 2, page_size: 25 }, { baseUrl: BASE_URL, fetcher });

  assert.deepEqual(requests, [
    `${BASE_URL}/coupons?search=spring+sale&state=active&page=2&page_size=20`,
    `${BASE_URL}/coupons/${COUPON_ID}`,
    `${BASE_URL}/coupons/${COUPON_ID}/redemptions?page=2&page_size=25`,
  ]);
});

test("coupon create, update and soft-delete use the backend contract", async () => {
  const requests: Array<{ url: string; method: string; body: string }> = [];
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ url: String(input), method: String(init?.method), body: String(init?.body ?? "") });
    if (init?.method === "DELETE") return Response.json({ message: "Coupon deleted" });
    return Response.json({ id: COUPON_ID, code: "SPRING", discount_type: "percent", value: "10" });
  };
  const payload: CouponCreatePayload = {
    code: "SPRING",
    name: null,
    description: null,
    modules: ["product"],
    discount_type: "percent",
    value: "10",
    currency: null,
    max_discount: null,
    min_order_amount: null,
    starts_at: null,
    ends_at: null,
    usage_limit: null,
    per_customer_limit: null,
    is_active: true,
    scope: "platform",
    tenant_ids: null,
  };
  await createCoupon(payload, { baseUrl: BASE_URL, fetcher });
  await updateCoupon(COUPON_ID, { is_active: false }, { baseUrl: BASE_URL, fetcher });
  const deleted = await deleteCoupon(COUPON_ID, { baseUrl: BASE_URL, fetcher });

  assert.deepEqual(requests, [
    { url: `${BASE_URL}/coupons`, method: "POST", body: JSON.stringify(payload) },
    { url: `${BASE_URL}/coupons/${COUPON_ID}`, method: "PATCH", body: JSON.stringify({ is_active: false }) },
    { url: `${BASE_URL}/coupons/${COUPON_ID}`, method: "DELETE", body: "" },
  ]);
  assert.deepEqual(deleted, { message: "Coupon deleted" });
});
