// @vitest-environment jsdom

import assert from "node:assert/strict";
import { test } from "vitest";

import { sanitizeEbookInlineStyle, sanitizeEbookViewerHtml } from "./ebook-viewer-sanitizer";

test("keeps author layout declarations in eBook viewer HTML", () => {
  const result = sanitizeEbookViewerHtml(
    '<figure class="ebook-image align-left" data-align="left" style="text-align:left;margin:0 auto"><img src="/api/v1/media/asset-1/file" width="320" height="160" style="width:45%;height:160px;object-position:left center;display:inline"></figure>',
  );

  assert.match(result, /class="ebook-image align-left"/);
  assert.match(result, /data-align="left"/);
  assert.match(result, /width="320"/);
  assert.match(result, /height="160"/);
  assert.match(result, /width:45%/);
  assert.match(result, /object-position:left center/);
});

test("filters unsafe markup and layout-escaping CSS", () => {
  const result = sanitizeEbookViewerHtml(
    '<script>alert(1)</script><img src="https://assets.example.test/a.png" onerror="alert(1)" style="position:fixed;width:30%;background-image:url(https://assets.example.test/track.png)">',
  );

  assert.doesNotMatch(result, /<script/);
  assert.doesNotMatch(result, /onerror/);
  assert.doesNotMatch(result, /position:fixed/);
  assert.doesNotMatch(result, /background-image/);
  assert.match(result, /width:30%/);
});

test("style sanitization is idempotent for editor round trips", () => {
  const once = sanitizeEbookInlineStyle("Text-Align : LEFT ; width:45%;;position:absolute");
  assert.equal(once, "text-align:LEFT;width:45%");
  assert.equal(sanitizeEbookInlineStyle(once), once);
});
