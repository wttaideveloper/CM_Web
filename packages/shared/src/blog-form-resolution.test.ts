import { strict as assert } from "node:assert";
import { test } from "vitest";

import type { BlogForm, BlogKind } from "./blogs-api";
import { isBlogFormTypeCompatible, resolveActiveBlogForm } from "./blog-form-resolution";

function form(
  id: string,
  type: BlogForm["type"],
  scope: BlogForm["scope"] = "global",
  tenantIds: string[] = [],
): BlogForm {
  return {
    id,
    name: id,
    type,
    mode: "configurable",
    version: 1,
    status: "active",
    scope,
    tenant_ids: tenantIds,
    sections: [],
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}

const kinds: readonly BlogKind[] = ["blog", "news", "both"];

test("form type compatibility is identical for every post kind", () => {
  for (const kind of kinds) {
    assert.equal(isBlogFormTypeCompatible("both", kind), true);
    assert.equal(isBlogFormTypeCompatible(kind, kind), true);
  }
  assert.equal(isBlogFormTypeCompatible("blog", "news"), false);
  assert.equal(isBlogFormTypeCompatible("news", "blog"), false);
});

test("exact type wins, shared both form is the fallback, and both has a deterministic order", () => {
  const forms = [form("shared", "both"), form("news", "news"), form("blog", "blog")];
  assert.equal(resolveActiveBlogForm(forms, "blog")?.id, "blog");
  assert.equal(resolveActiveBlogForm(forms, "news")?.id, "news");
  assert.equal(resolveActiveBlogForm(forms, "both")?.id, "shared");

  assert.equal(resolveActiveBlogForm([form("shared", "both"), form("blog", "blog")], "news")?.id, "shared");
  assert.equal(resolveActiveBlogForm([form("news", "news"), form("blog", "blog")], "both")?.id, "blog");
});

test("a single shared form can author blog, news, and both post kinds", () => {
  const forms = [form("shared", "both")];
  for (const kind of kinds) {
    assert.equal(resolveActiveBlogForm(forms, kind)?.id, "shared");
  }
});

test("tenant assignment outranks global configuration for the same compatibility rank", () => {
  const forms = [
    form("global-exact", "blog"),
    form("tenant-shared", "both", "selected", ["tenant-1"]),
    form("other-tenant", "blog", "selected", ["tenant-2"]),
  ];
  assert.equal(resolveActiveBlogForm(forms, "blog", { enterpriseId: "tenant-1" })?.id, "tenant-shared");
  assert.equal(resolveActiveBlogForm(forms, "blog", { enterpriseId: "tenant-2" })?.id, "other-tenant");
});

test("a preferred historical form is used only when it still fits the selected post type", () => {
  const forms = [form("historical-news", "news"), form("current-blog", "blog")];
  assert.equal(
    resolveActiveBlogForm(forms, "blog", { preferredFormId: "historical-news" })?.id,
    "current-blog",
  );
  assert.equal(
    resolveActiveBlogForm(forms, "news", { preferredFormId: "historical-news" })?.id,
    "historical-news",
  );
});
