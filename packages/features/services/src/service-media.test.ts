import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { createService, uploadServiceBannerImage } from "./services/service.service.ts";
import {
  buildServiceBannerUpdatePayload,
  getServiceNameInitials,
  parseServiceBannerUploadResponse,
  resolveServiceBannerImageUrl,
  validateServiceBannerFile,
} from "./service-media.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function imageFile(size = 10, type = "image/png"): File {
  return new File([new Uint8Array(size)], "banner.png", { type });
}

test("uploads a valid Service banner with the confirmed form fields", async () => {
  let requestBody: FormData | null = null;
  let requestUrl = "";
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestBody = init?.body as FormData;
    return jsonResponse({ url: "/api/v1/uploads/services/banner.png", name: "banner.png", size: 10, type: "image/png" });
  }) as typeof fetch;

  const uploaded = await uploadServiceBannerImage(imageFile());

  assert.equal(requestUrl, "/api/v1/uploads/");
  assert.equal(requestBody?.get("folder"), "services");
  assert.equal((requestBody?.get("file") as File).name, "banner.png");
  assert.equal(uploaded.url, "/api/v1/uploads/services/banner.png");
});

test("supports a Platform Admin BFF upload path without changing the default", async () => {
  let requestUrl = "";
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return jsonResponse({ url: "/api/v1/uploads/services/banner.png", name: "banner.png", size: 10, type: "image/png" });
  }) as typeof fetch;

  await uploadServiceBannerImage(imageFile(), "/api/platform-super-admin/services/uploads/");

  assert.equal(requestUrl, "/api/platform-super-admin/services/uploads/");
});

test("rejects unsupported Service banner MIME types and files over 5 MB", () => {
  assert.match(validateServiceBannerFile(imageFile(10, "application/pdf")).error ?? "", /JPEG, PNG, or WebP/);
  assert.match(validateServiceBannerFile(imageFile(5 * 1024 * 1024 + 1)).error ?? "", /5 MB/);
});

test("rejects an upload response without a safe banner URL", () => {
  assert.throws(
    () => parseServiceBannerUploadResponse({ url: "javascript:alert(1)", name: "x.png", size: 1, type: "image/png" }),
    /invalid Service banner URL/,
  );
});

test("converts upload network failures into a safe retryable error", async () => {
  globalThis.fetch = (async () => {
    throw new Error("network down");
  }) as typeof fetch;

  await assert.rejects(
    () => uploadServiceBannerImage(imageFile()),
    /could not reach|connection/i,
  );
});

test("includes banner_image in the Service create payload", async () => {
  let body = "";
  globalThis.fetch = (async (_input, init) => {
    body = String(init?.body);
    return jsonResponse({ id: "service-1" });
  }) as typeof fetch;

  await createService({
    enterprise_id: "enterprise-1",
    service_name: "Yoga",
    service_description: "A service",
    service_category: "Wellness",
    service_price: 10,
    duration: 30,
    availability_status: true,
    service_status: true,
    requires_approval: false,
    banner_image: "/api/v1/uploads/services/banner.png",
  });

  assert.equal(JSON.parse(body).banner_image, "/api/v1/uploads/services/banner.png");
});

test("preserves an unchanged edit banner and distinguishes replacement from removal", () => {
  const original = "/api/v1/uploads/services/original.png";
  const replacement = "/api/v1/uploads/services/replacement.png";

  assert.deepEqual(buildServiceBannerUpdatePayload(original, original), {});
  assert.deepEqual(buildServiceBannerUpdatePayload(original, replacement), { banner_image: replacement });
  assert.deepEqual(buildServiceBannerUpdatePayload(original, null), { banner_image: null });
});

test("resolves only relative upload paths and safe absolute media URLs", () => {
  assert.equal(resolveServiceBannerImageUrl("/api/v1/uploads/services/banner.png"), "/api/v1/uploads/services/banner.png");
  assert.equal(resolveServiceBannerImageUrl("/api/v1/uploads/services/../banner.png"), null);
  assert.equal(resolveServiceBannerImageUrl("https://marketplace.example.com/api/v1/uploads/services/banner.png"), "https://marketplace.example.com/api/v1/uploads/services/banner.png");
  assert.equal(resolveServiceBannerImageUrl("/api/v1/events/media/event.png"), null);
  assert.equal(resolveServiceBannerImageUrl("javascript:alert(1)"), null);
  assert.equal(resolveServiceBannerImageUrl(null), null);
});

test("builds safe Service name initials for banner fallbacks", () => {
  assert.equal(getServiceNameInitials("Yoga Class"), "YC");
  assert.equal(getServiceNameInitials("  strength   &   mobility  "), "S&");
  assert.equal(getServiceNameInitials("   "), "S");
  assert.equal(getServiceNameInitials(null), "S");
});
