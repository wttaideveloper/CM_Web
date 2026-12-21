import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  buildServiceListUrl,
  createService,
  deactivateService,
  getServices,
  getServicesPage,
  getProviderAssignedServices,
  normalizePaginatedServiceList,
  updateService,
} from "./services/service.service.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Bad Request",
    json: async () => body,
  } as Response;
}

function service(id: string) {
  return {
    id,
    enterprise_id: "enterprise-1",
    service_name: `Service ${id}`,
    service_description: "",
    service_category: "Coaching",
    service_price: 10,
    duration: 30,
    availability_status: true,
    service_status: true,
  };
}

test("serializes all documented Service list query parameters", () => {
  const url = new URL(`http://localhost${buildServiceListUrl({
    search: " yoga & wellness ",
    tenant_id: "tenant-1",
    enterprise_id: "enterprise-1",
    category: "Coaching",
    location_id: "location-1",
    status: "active",
    page: 3,
    page_size: 20,
  })}`);

  assert.deepEqual(Object.fromEntries(url.searchParams), {
    search: "yoga & wellness",
    tenant_id: "tenant-1",
    enterprise_id: "enterprise-1",
    category: "Coaching",
    location_id: "location-1",
    status: "active",
    page: "3",
    page_size: "20",
  });
});

test("serializes search and filter changes with enterprise scope on page one", () => {
  const url = new URL(`http://localhost${buildServiceListUrl({
    search: "consult",
    enterprise_id: "enterprise-1",
    category: "Coaching",
    status: "active",
    page: 1,
    page_size: 20,
  })}`);

  assert.equal(url.searchParams.get("enterprise_id"), "enterprise-1");
  assert.equal(url.searchParams.get("search"), "consult");
  assert.equal(url.searchParams.get("category"), "Coaching");
  assert.equal(url.searchParams.get("status"), "active");
  assert.equal(url.searchParams.get("page"), "1");
});

test("supports the Platform Admin Super Admin BFF without changing the default Service API", () => {
  const url = new URL(`http://localhost${buildServiceListUrl({ page: 1, page_size: 20 }, "/api/platform-super-admin/services")}`);

  assert.equal(url.pathname, "/api/platform-super-admin/services/");
  assert.equal(url.searchParams.get("page"), "1");
  assert.equal(url.searchParams.get("page_size"), "20");
});

test("loads the paginated Service contract through the supplied Platform BFF", async () => {
  let requestedUrl = "";
  globalThis.fetch = (async (input) => {
    requestedUrl = String(input);
    return jsonResponse({
      items: [service("platform")],
      pagination: { total: 1, page: 1, page_size: 20, total_pages: 1 },
    });
  }) as typeof fetch;

  const page = await getServicesPage(
    { page: 1, page_size: 20, status: "active" },
    undefined,
    "/api/platform-super-admin/services",
  );

  assert.match(requestedUrl, /^\/api\/platform-super-admin\/services\/\?/);
  assert.equal(new URL(`http://localhost${requestedUrl}`).searchParams.get("status"), "active");
  assert.equal(page.items[0]?.id, "platform");
});

test("loads Provider assigned Services through the backend-scoped Service list", async () => {
  let requestedUrl = "";
  globalThis.fetch = (async (input) => {
    requestedUrl = String(input);
    return jsonResponse({
      items: [service("assigned")],
      pagination: { total: 1, page: 2, page_size: 10, total_pages: 1 },
    });
  }) as typeof fetch;

  const page = await getProviderAssignedServices({
    enterpriseId: "enterprise-1",
    search: "assigned",
    page: 2,
    pageSize: 10,
  });

  const url = new URL(`http://localhost${requestedUrl}`);
  assert.equal(url.pathname, "/api/v1/services/");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    enterprise_id: "enterprise-1",
    search: "assigned",
    page: "2",
    page_size: "10",
  });
  assert.equal(page.items[0]?.id, "assigned");
});

test("normalizes exact pagination metadata and valid empty pages", () => {
  assert.deepEqual(
    normalizePaginatedServiceList({
      items: [],
      pagination: { total: 0, page: 1, page_size: 20, total_pages: 0 },
    }),
    { items: [], pagination: { total: 0, page: 1, page_size: 20, total_pages: 0 } },
  );
});

test("rejects malformed list envelopes instead of inventing pagination", () => {
  assert.throws(
    () => normalizePaginatedServiceList({ items: [service("1")] }),
    /services response is malformed/,
  );
  assert.throws(
    () => normalizePaginatedServiceList({
      items: [service("1")],
      pagination: { total: 1, page: 0, page_size: 20, total_pages: 1 },
    }),
    /pagination metadata is malformed/,
  );
});

test("preserves legacy getServices array compatibility", async () => {
  globalThis.fetch = async () => jsonResponse({ items: [service("legacy")] });

  assert.deepEqual(await getServices(), [service("legacy")]);
});

test("reports backend request failures", async () => {
  globalThis.fetch = async () => jsonResponse({ detail: "failure" }, 503);

  await assert.rejects(() => getServicesPage({ page: 1, page_size: 20 }), /503/);
});

test("preserves backend validation details for Service creation failures", async () => {
  globalThis.fetch = async () => jsonResponse({ detail: "A service name is already in use." }, 422);

  await assert.rejects(
    () => createService({
      enterprise_id: "enterprise-1",
      service_name: "Yoga",
      service_description: "A service",
      service_category: "Wellness",
      service_price: 10,
      duration: 30,
      availability_status: true,
      service_status: true,
      requires_approval: false,
    }),
    /422.*A service name is already in use/,
  );
});

test("serializes booking approval explicitly for Service creation", async () => {
  const requests: unknown[] = [];
  globalThis.fetch = (async (_input, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return jsonResponse({ id: "service-1" });
  }) as typeof fetch;

  const payload = {
    enterprise_id: "enterprise-1",
    service_name: "Yoga",
    service_description: "A service",
    service_category: "Wellness",
    service_price: 10,
    duration: 30,
    availability_status: true,
    service_status: true,
    requires_approval: true,
  } as const;

  await createService(payload);
  await createService({ ...payload, requires_approval: false });

  assert.equal((requests[0] as { requires_approval: boolean }).requires_approval, true);
  assert.equal((requests[1] as { requires_approval: boolean }).requires_approval, false);
});

test("serializes confirmed advanced availability fields through Service POST", async () => {
  let requestUrl = "";
  let requestBody: unknown;
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestBody = JSON.parse(String(init?.body));
    return jsonResponse({ id: "service-1" });
  }) as typeof fetch;

  await createService({
    enterprise_id: "enterprise-1",
    service_name: "Holiday consultation",
    service_description: "A service",
    service_category: "Wellness",
    service_price: 10,
    duration: 30,
    availability_status: true,
    service_status: true,
    min_notice_minutes: null,
    max_advance_days: 30,
    blocked_periods: [{
      start_date: "2026-12-25",
      end_date: "2026-12-25",
      start_time: "09:00",
      end_time: "17:00",
      reason: "Holiday",
    }],
  });

  assert.equal(requestUrl, "/api/v1/services/");
  assert.deepEqual(requestBody, {
    enterprise_id: "enterprise-1",
    service_name: "Holiday consultation",
    service_description: "A service",
    service_category: "Wellness",
    service_price: 10,
    duration: 30,
    availability_status: true,
    service_status: true,
    min_notice_minutes: null,
    max_advance_days: 30,
    blocked_periods: [{
      start_date: "2026-12-25",
      end_date: "2026-12-25",
      start_time: "09:00",
      end_time: "17:00",
      reason: "Holiday",
    }],
  });
});

test("serializes booking approval through the existing Service PUT update", async () => {
  const requestInits: RequestInit[] = [];
  globalThis.fetch = (async (_input, init) => {
    requestInits.push(init ?? {});
    return jsonResponse({ id: "service-1" });
  }) as typeof fetch;

  await updateService("service-1", { requires_approval: true });
  await updateService("service-1", { requires_approval: false });

  assert.equal(requestInits[0]?.method, "PUT");
  assert.deepEqual(JSON.parse(String(requestInits[0]?.body)), { requires_approval: true });
  assert.deepEqual(JSON.parse(String(requestInits[1]?.body)), { requires_approval: false });
});

test("serializes advanced availability through the existing Service PUT without changing the route", async () => {
  let requestUrl = "";
  let requestBody: unknown;
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestBody = JSON.parse(String(init?.body));
    return jsonResponse({ id: "service-1" });
  }) as typeof fetch;

  await updateService("service-1", {
    min_notice_minutes: null,
    max_advance_days: 30,
    blocked_periods: [{
      start_date: "2026-11-29",
      end_date: "2026-11-29",
      start_time: "09:00",
      end_time: "17:00",
      reason: "Provider unavailable",
    }],
  });

  assert.equal(requestUrl, "/api/v1/services/service-1");
  assert.deepEqual(requestBody, {
    min_notice_minutes: null,
    max_advance_days: 30,
    blocked_periods: [{
      start_date: "2026-11-29",
      end_date: "2026-11-29",
      start_time: "09:00",
      end_time: "17:00",
      reason: "Provider unavailable",
    }],
  });
});

test("normalizes availability returned by Service deactivation", async () => {
  globalThis.fetch = async () => jsonResponse({
    id: "service-1",
    availability: [
      { day: "Monday", slots: ["09:00-10:00"] },
      { day: "Tuesday", date: "2026-06-23", slots: ["10:00-11:00"] },
    ],
  });

  const updatedService = await deactivateService("service-1");

  assert.deepEqual(updatedService.availability, [
    { day: "Tuesday", date: "2026-06-23", slots: ["10:00-11:00"] },
  ]);
});

test("keeps the capacity conflict explicit when the existing Service PUT is rejected", async () => {
  globalThis.fetch = async () => jsonResponse({ detail: { code: "CAPACITY_BELOW_BOOKINGS", message: "Capacity is below confirmed bookings." } }, 409);

  await assert.rejects(
    () => updateService("service-1", { max_participants: 1 }),
    /reduce capacity below existing bookings/,
  );
});

test("preserves availability schedule changes in the existing Service PUT payload", async () => {
  let requestInit: RequestInit | undefined;
  globalThis.fetch = (async (_input, init) => {
    requestInit = init;
    return jsonResponse({ id: "service-1" });
  }) as typeof fetch;

  await updateService("service-1", {
    availability_schedule: [{ day: "monday", is_available: true, start_time: "09:00", end_time: "10:00", slot_length: "30" }],
  });

  assert.equal(requestInit?.method, "PUT");
  assert.deepEqual(JSON.parse(String(requestInit?.body)), {
    availability_schedule: [{ day: "monday", is_available: true, start_time: "09:00", end_time: "10:00", slot_length: "30" }],
  });
});

test("keeps out-of-order page requests independent", async () => {
  let resolveFirst: ((response: Response) => void) | undefined;
  let resolveSecond: ((response: Response) => void) | undefined;

  globalThis.fetch = ((input: RequestInfo | URL) => {
    const target = String(input);
    return new Promise<Response>((resolve) => {
      if (target.includes("page=1")) {
        resolveFirst = resolve;
      } else {
        resolveSecond = resolve;
      }
    });
  }) as typeof fetch;

  const firstRequest = getServicesPage({ page: 1, page_size: 20 });
  const secondRequest = getServicesPage({ page: 2, page_size: 20 });

  resolveSecond?.(jsonResponse({ items: [service("second")], pagination: { total: 2, page: 2, page_size: 20, total_pages: 2 } }));
  resolveFirst?.(jsonResponse({ items: [service("first")], pagination: { total: 2, page: 1, page_size: 20, total_pages: 2 } }));

  assert.equal((await secondRequest).items[0]?.id, "second");
  assert.equal((await firstRequest).items[0]?.id, "first");
});
