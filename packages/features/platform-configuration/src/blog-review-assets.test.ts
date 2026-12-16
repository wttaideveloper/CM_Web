import { strict as assert } from "node:assert";
import { test } from "vitest";

import { resolvePlatformReviewAssetUrl } from "./blog-review-assets.ts";

const ORIGIN = "https://marketplace-api.wisdomtoothstage.tech";

test("routes approved Blog media through the authenticated review proxy", () => {
  const url = `${ORIGIN}/api/v1/cms/blogs/files/46adf629-b48f-43af-a112-a8a1de794d09`;
  assert.equal(
    resolvePlatformReviewAssetUrl(url),
    `/api/platform-super-admin/event-media?url=${encodeURIComponent(url)}`,
  );
});

test("routes approved Event media through the authenticated review proxy", () => {
  const url = `${ORIGIN}/api/v1/events/media/summit-banner.png`;
  assert.equal(
    resolvePlatformReviewAssetUrl(url),
    `/api/platform-super-admin/event-media?url=${encodeURIComponent(url)}`,
  );
});

test("routes approved Training upload media through the authenticated review proxy", () => {
  const url = `${ORIGIN}/api/v1/trainings/upload/userflow_web_review_and_rating.pdf`;
  assert.equal(
    resolvePlatformReviewAssetUrl(url),
    `/api/platform-super-admin/event-media?url=${encodeURIComponent(url)}`,
  );
});

test("keeps legacy relative Blog paths on the dedicated Blogs BFF", () => {
  assert.equal(
    resolvePlatformReviewAssetUrl("/api/v1/cms/blogs/files/asset-1?download=1"),
    "/api/platform-super-admin/blogs/cms/blogs/files/asset-1?download=1",
  );
});

test("does not proxy arbitrary links, credentials, or nested media paths", () => {
  assert.equal(resolvePlatformReviewAssetUrl("https://example.com/image.png"), "https://example.com/image.png");
  assert.equal(resolvePlatformReviewAssetUrl("https://user:pass@example.com/api/v1/events/media/a.png"), "https://user:pass@example.com/api/v1/events/media/a.png");
  assert.equal(resolvePlatformReviewAssetUrl(`${ORIGIN}/api/v1/trainings/upload/nested/a.pdf`), `${ORIGIN}/api/v1/trainings/upload/nested/a.pdf`);
  assert.equal(resolvePlatformReviewAssetUrl("javascript:alert(1)"), "javascript:alert(1)");
  assert.equal(resolvePlatformReviewAssetUrl(null), "");
});
