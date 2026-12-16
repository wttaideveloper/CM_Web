import assert from "node:assert/strict";
import { test } from "vitest";

import { getTrainingMediaPreviewUrl } from "./training-media-url.ts";

const PROXY_PATH = "/api/platform-super-admin/event-media";
const PUBLIC_ORIGIN = "https://marketplace-api.wisdomtoothstage.tech";
const STORED_NAME = "userflow_web_review_and_rating.pdf";

test("keeps inline data URLs and empty values unchanged", () => {
  const dataUrl = "data:application/pdf;base64,JVBERi0xLjQ=";
  assert.equal(getTrainingMediaPreviewUrl(dataUrl, { proxyPath: PROXY_PATH }), dataUrl);
  assert.equal(getTrainingMediaPreviewUrl("   ", { proxyPath: PROXY_PATH }), null);
});

test("leaves stored relative Training paths direct when no proxy path is supplied", () => {
  const path = `/api/v1/trainings/upload/${STORED_NAME}`;
  assert.equal(getTrainingMediaPreviewUrl(path), path);
});

test("routes a relative Training upload path through the supplied proxy", () => {
  const path = `/api/v1/trainings/upload/${STORED_NAME}?download=1`;
  assert.equal(
    getTrainingMediaPreviewUrl(path, { proxyPath: PROXY_PATH, publicMediaOrigin: PUBLIC_ORIGIN }),
    `${PROXY_PATH}?url=${encodeURIComponent(`${PUBLIC_ORIGIN}${path}`)}`,
  );
});

test("does not guess a media origin for a relative path when none is configured", () => {
  const path = `/api/v1/trainings/upload/${STORED_NAME}`;
  assert.equal(getTrainingMediaPreviewUrl(path, { proxyPath: PROXY_PATH, publicMediaOrigin: null }), path);
});

test("routes an absolute Training upload URL through the supplied proxy without its fragment", () => {
  const url = `${PUBLIC_ORIGIN}/api/v1/trainings/upload/${STORED_NAME}?v=2#page=1`;
  assert.equal(
    getTrainingMediaPreviewUrl(url, { proxyPath: PROXY_PATH }),
    `${PROXY_PATH}?url=${encodeURIComponent(`${PUBLIC_ORIGIN}/api/v1/trainings/upload/${STORED_NAME}?v=2`)}`,
  );
});

test("does not proxy non-upload paths, unsafe paths, or other media paths", () => {
  for (const value of [
    "/api/v1/media/asset-1/file",
    "/api/v1/trainings/upload/a/b",
    "/api/v1/trainings/upload/a%2Fb",
    `${PUBLIC_ORIGIN}/api/v1/users/me`,
  ]) {
    assert.equal(getTrainingMediaPreviewUrl(value, { proxyPath: PROXY_PATH, publicMediaOrigin: PUBLIC_ORIGIN }), value, value);
  }
});
