import { strict as assert } from "node:assert";
import { test } from "vitest";

import type { BlogFormField, BlogFormSection } from "./blogs-api";
import {
  fallbackBlogFormFields,
  filterBlogCustomFieldValuesForAudience,
  filterBlogFormSectionsForAudience,
  formatBlogFieldValue,
  isBlogAdminOnlyField,
  normalizeBlogFieldType,
  orderBlogFormSections,
  parseBlogFieldOptions,
  resolveBlogDetailSections,
  resolveBlogFieldHelpText,
  resolveBlogFieldPlaceholder,
  safeBlogExternalUrl,
  serializeBlogCustomFieldValues,
  validateBlogCustomFieldValues,
  validateBlogFieldValue,
} from "./blog-field-values";

function field(overrides: Partial<BlogFormField> = {}): BlogFormField {
  return {
    id: "field-1",
    key: "field_one",
    label: "Field One",
    type: "text",
    required: false,
    visible: true,
    order: 1,
    ...overrides,
  };
}

function section(overrides: Partial<BlogFormSection> = {}): BlogFormSection {
  return {
    id: "section-1",
    title: "Section One",
    order: 1,
    visible: true,
    fields: [],
    ...overrides,
  };
}

test("normalizes every Blog field alias to a supported renderer", () => {
  assert.equal(normalizeBlogFieldType("short_text"), "text");
  assert.equal(normalizeBlogFieldType("rich_text_editor"), "rich_text");
  assert.equal(normalizeBlogFieldType("long text"), "textarea");
  assert.equal(normalizeBlogFieldType("dropdown"), "select");
  assert.equal(normalizeBlogFieldType("radio_group"), "radio");
  assert.equal(normalizeBlogFieldType("checkbox group"), "multi_select");
  assert.equal(normalizeBlogFieldType("toggle"), "checkbox");
  assert.equal(normalizeBlogFieldType("numeric"), "number");
  assert.equal(normalizeBlogFieldType("time_picker"), "time");
  assert.equal(normalizeBlogFieldType("reference_url"), "url");
  assert.equal(normalizeBlogFieldType("additional_images"), "media_upload");
  assert.equal(normalizeBlogFieldType("supporting_document"), "file_upload");
  assert.equal(normalizeBlogFieldType("tag_input"), "tags");
});

test("parses comma, newline, labelled, and object-shaped options", () => {
  assert.deepEqual(
    parseBlogFieldOptions({ options: "one, two|Two label\nthree" }),
    [
      { value: "one", label: "one" },
      { value: "two", label: "Two label" },
      { value: "three", label: "three" },
    ],
  );
  assert.deepEqual(
    parseBlogFieldOptions({ options: [{ value: "a", label: "Alpha" }, { value: "b" }] }),
    [
      { value: "a", label: "Alpha" },
      { value: "b", label: "b" },
    ],
  );
});

test("orders sections and fields by configured order instead of array position", () => {
  const ordered = orderBlogFormSections([
    section({
      id: "second",
      order: 2,
      fields: [field({ id: "late", key: "late", order: 9 }), field({ id: "early", key: "early", order: 1 })],
    }),
    section({ id: "first", order: 1, fields: [field({ id: "only", key: "only" })] }),
  ]);
  assert.deepEqual(ordered.map((item) => item.id), ["first", "second"]);
  assert.deepEqual(ordered[1]?.fields.map((item) => item.id), ["early", "late"]);
});

test("builds fallback fields for custom values absent from the active form", () => {
  const values = {
    field_rich_text_1234: "<p>Details</p>",
    field_multi_select_1234: ["a", "b"],
    title: "Root field",
  };
  const sections = resolveBlogDetailSections(
    [section({ fields: [field({ key: "field_known" })] })],
    values,
  );
  assert.equal(sections.length, 2);
  assert.deepEqual(sections[1]?.fields.map((item) => item.key), [
    "field_rich_text_1234",
    "field_multi_select_1234",
  ]);
  assert.equal(sections[1]?.fields[0]?.type, "rich_text");
  assert.equal(sections[1]?.fields[1]?.type, "multi_select");
  assert.deepEqual(fallbackBlogFormFields(values, new Set(["field_known"])).length, 2);
});

test("preserves custom fields configured within protected section 1 without creating fallback section", () => {
  const sections = resolveBlogDetailSections(
    [
      section({
        id: "section-core",
        title: "Main Article Details",
        order: 0,
        fields: [
          field({ key: "title", label: "Title" }),
          field({ key: "field_text_9557", label: "Author Byline & Credentials" }),
          field({ key: "field_select_4797", label: "Article Subtitle" }),
        ],
      }),
      section({
        id: "section-links",
        title: "Medical & Research Links",
        order: 1,
        fields: [field({ key: "field_reviewed_by", label: "Medically Reviewed By" })],
      }),
    ],
    {
      field_text_9557: "Dr. Elena Rostova",
      field_select_4797: "Mitochondrial optimization",
      field_reviewed_by: "Dr. Marcus Vance",
    },
  );

  assert.equal(sections.length, 2);
  assert.equal(sections[0]?.title, "Main Article Details");
  assert.equal(sections[0]?.fields[1]?.label, "Author Byline & Credentials");
  assert.equal(sections[0]?.fields[2]?.label, "Article Subtitle");
  assert.equal(sections[1]?.title, "Medical & Research Links");
  assert.equal(sections.some((s) => s.id === "custom-fallback"), false);
});

test("formats custom values with Intl and configured option labels", () => {
  const selectField = field({ type: "select", validation: { options: "urgent|High priority, normal" } });
  assert.equal(formatBlogFieldValue("urgent", selectField, { locale: "en-US" }), "High priority");
  assert.equal(
    formatBlogFieldValue(12345.6, field({ type: "number" }), { locale: "en-US" }),
    "12,345.6",
  );
  assert.equal(
    formatBlogFieldValue("2026-11-18", field({ type: "date" }), { locale: "en-US", timeZone: "UTC" }),
    "18-11-2026",
  );
  assert.equal(formatBlogFieldValue("14:05", field({ type: "time" }), { locale: "en-US" }), "2:05 PM");
  assert.equal(formatBlogFieldValue(true), "Yes");
  assert.equal(formatBlogFieldValue(["a", "b"]), "a, b");
});

test("rejects unsafe external links and accepts local relative links", () => {
  assert.equal(safeBlogExternalUrl("javascript:alert(1)"), null);
  assert.equal(safeBlogExternalUrl("https://user:pass@example.com"), null);
  assert.equal(safeBlogExternalUrl("/api/v1/cms/blogs/files/asset"), "/api/v1/cms/blogs/files/asset");
  assert.equal(safeBlogExternalUrl("https://example.com/guide"), "https://example.com/guide");
});

test("validates required, choice, number, URL, and text-length rules", () => {
  assert.match(validateBlogFieldValue(field({ required: true }), undefined) ?? "", /required/);
  assert.match(
    validateBlogFieldValue(field({ type: "select", validation: { options: "a,b" } }), "c") ?? "",
    /valid option/,
  );
  assert.match(
    validateBlogFieldValue(field({ type: "number", validation: { min: 1, max: 5 } }), 8) ?? "",
    /at most 5/,
  );
  assert.match(
    validateBlogFieldValue(field({ type: "url" }), "javascript:alert(1)") ?? "",
    /valid http\(s\) link/,
  );
  assert.match(
    validateBlogFieldValue(field({ type: "text", validation: { max_length: 3 } }), "abcdef") ?? "",
    /at most 3/,
  );
  assert.equal(validateBlogFieldValue(field({ type: "text" }), "abc"), null);
});

test("suppresses generated palette descriptions while keeping authored help and placeholders", () => {
  assert.equal(resolveBlogFieldHelpText(field({ help_text: " Single line textual input for alphanumeric data. " })), null);
  assert.equal(resolveBlogFieldHelpText(field({ help_text: "  " })), null);
  assert.equal(resolveBlogFieldHelpText(field({ help_text: " Explain why this is needed. " })), "Explain why this is needed.");
  assert.equal(resolveBlogFieldPlaceholder(field({ placeholder: "Choose a date..." })), null);
  assert.equal(resolveBlogFieldPlaceholder(field({ placeholder: " e.g. 2026-11-18 " })), "e.g. 2026-11-18");
});

test("uses form visibility metadata for customer-safe sections and values", () => {
  const sections = [
    section({
      fields: [field({ key: "public_note" }), field({ key: "secret_note", visibility_scope: "admin_only" })],
    }),
    section({
      id: "section-admin",
      title: "Internal",
      type: "admin_notes",
      fields: [field({ key: "editor_note" })],
    }),
  ];
  const values = { public_note: "Public", secret_note: "Secret", editor_note: "Internal", legacy_admin: "Legacy" };

  const customerSections = filterBlogFormSectionsForAudience(sections, "customer");
  assert.deepEqual(customerSections.map((item) => item.id), ["section-1"]);
  assert.deepEqual(customerSections[0]?.fields.map((item) => item.key), ["public_note"]);
  assert.deepEqual(Object.keys(filterBlogCustomFieldValuesForAudience(sections, values, "customer")), ["public_note"]);
  assert.deepEqual(Object.keys(filterBlogCustomFieldValuesForAudience(sections, values, "admin")), [
    "public_note",
    "secret_note",
    "editor_note",
    "legacy_admin",
  ]);
  assert.equal(isBlogAdminOnlyField(sections[1], sections[1]?.fields[0]), true);
});

test("validates and serializes every custom field with the same type rules", () => {
  const fields = [
    field({ key: "count", type: "number" }),
    field({ key: "accepted", type: "checkbox" }),
    field({ key: "labels", type: "tags" }),
    field({ key: "reference", type: "url" }),
  ];
  assert.deepEqual(
    validateBlogCustomFieldValues([section({ fields })], {
      count: "not-a-number",
      accepted: true,
      labels: ["one", "two"],
      reference: "javascript:alert(1)",
    }),
    { count: "Field One must be a number.", reference: "Field One must be a valid http(s) link." },
  );
  assert.deepEqual(
    serializeBlogCustomFieldValues(
      { count: "3", accepted: "true", labels: "one,two", reference: "https://example.com" },
      fields,
    ),
    { count: 3, accepted: true, labels: ["one", "two"], reference: "https://example.com" },
  );
});
