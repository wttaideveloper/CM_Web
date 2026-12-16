// @vitest-environment jsdom

import assert from "node:assert/strict";
import { test } from "vitest";

import { buildEbookPageHtml } from "./ebook-page-html";

test("preserves inline image order, size, alignment attributes and author styles", () => {
  const html = [
    "<p>Intro paragraph</p>",
    '<img src="/api/v1/media/asset-1/file" alt="Growth chart" class="ebook-image align-left" data-align="left" data-caption="Chart" width="320" height="160" style="max-width:100%;width:45%;height:160px;object-fit:contain;object-position:left center;display:inline;margin:0">',
    "<p>Paragraph after the image</p>",
  ].join("");

  const result = buildEbookPageHtml({ content_html: html }, true);
  const introIndex = result.indexOf("Intro paragraph");
  const imageIndex = result.indexOf("<img");
  const afterIndex = result.indexOf("Paragraph after the image");

  assert.ok(introIndex >= 0 && introIndex < imageIndex && imageIndex < afterIndex);
  assert.match(result, /src="\/api\/platform-super-admin\/media-asset\/asset-1\/file"/);
  assert.match(result, /class="ebook-image align-left"/);
  assert.match(result, /data-align="left"/);
  assert.match(result, /width="320"/);
  assert.match(result, /height="160"/);
  assert.match(result, /width:45%/);
  assert.match(result, /height:160px/);
  assert.match(result, /object-position:left center/);
  assert.match(result, /display:inline/);
  assert.match(result, /margin:0/);
});

test("replaces image placeholders in place without overriding stored dimensions", () => {
  const result = buildEbookPageHtml({
    content_html: '<p>Before</p><div data-image-id="image-1"></div><p>After</p>',
    images: [{
      id: "image-1",
      asset_id: "asset-2",
      width: "small",
      height: "180px",
      style: "width:35%;height:180px;object-position:right center",
      class: "author-photo",
      data_align: "right",
    }],
  }, false);

  const beforeIndex = result.indexOf("Before");
  const imageIndex = result.indexOf("<img");
  const afterIndex = result.indexOf("After");

  assert.ok(beforeIndex >= 0 && beforeIndex < imageIndex && imageIndex < afterIndex);
  assert.match(result, /src="\/api\/v1\/media\/asset-2\/file"/);
  assert.match(result, /width:35%/);
  assert.match(result, /height:180px/);
  assert.match(result, /object-position:right center/);
  assert.match(result, /data-align="right"/);
  assert.match(result, /class="author-photo"/);
  assert.doesNotMatch(result, /width:45%;height:auto/);
});

test("keeps large structured images full width without inventing display styles", () => {
  const result = buildEbookPageHtml({
    images: [{ id: "image-3", asset_id: "asset-3", width: "large", fit: "contain", position: "center" }],
  }, false);

  assert.match(result, /width:100%/);
  assert.doesNotMatch(result, /display:block/);
});

test("drops unsafe CSS while keeping author-presented images", () => {
  const result = buildEbookPageHtml({
    content_html: '<img src="https://assets.example.test/photo.png" alt="Photo" style="position:fixed;width:30%;background-image:url(https://assets.example.test/track.png)">',
  }, false);

  assert.match(result, /<img/);
  assert.match(result, /width:30%/);
  assert.doesNotMatch(result, /position:fixed/);
  assert.doesNotMatch(result, /background-image/);
});
