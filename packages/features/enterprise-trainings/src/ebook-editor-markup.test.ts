import assert from "node:assert/strict";
import { test } from "vitest";

import { buildEbookCodeMarkup, buildEbookTableMarkup, escapeEbookHtmlText } from "./ebook-editor-markup.ts";

test("escapes author text before it becomes eBook HTML", () => {
  assert.equal(escapeEbookHtmlText('<script>alert("x")</script> & \'y\''), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;");
});

test("code blocks use only backend-allowed tags", () => {
  const markup = buildEbookCodeMarkup("if (a < b && c > d) { return '<x>'; }");
  assert.equal(markup, "<pre><code>if (a &lt; b &amp;&amp; c &gt; d) { return &#39;&lt;x&gt;&#39;; }</code></pre><p><br></p>");
});

test("tables rely on semantic structure instead of stripped styling", () => {
  const markup = buildEbookTableMarkup();
  assert.match(markup, /^<table><thead><tr>/);
  assert.match(markup, /<th style="text-align:left">Heading 1<\/th>/);
  assert.match(markup, /<td>Cell 1<\/td>/);
  assert.doesNotMatch(markup, /border|padding|background/);
});
