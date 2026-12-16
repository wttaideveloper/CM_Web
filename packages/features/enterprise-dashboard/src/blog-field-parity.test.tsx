// @vitest-environment jsdom

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  filterBlogCustomFieldValuesForAudience,
  type BlogCustomFieldValue,
  type BlogFormField,
  type BlogFormSection,
} from "@ihp/shared";

import { BlogCustomFieldsRenderer } from "./BlogCustomFieldsRenderer";
import { BlogFormFieldsDisplay } from "./BlogFormFieldsDisplay";

const SECTION_BADGE_CLASS =
  "rounded-md bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800";
const FIELD_BADGE_CLASS =
  "rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800";

function field(
  id: string,
  key: string,
  type: string,
  overrides: Partial<BlogFormField> = {},
): BlogFormField {
  return {
    id,
    key,
    label: key,
    type,
    required: false,
    visible: true,
    order: Number(id.replace(/\D/g, "")) || 1,
    ...overrides,
  };
}

function renderRenderer(
  sections: BlogFormSection[],
  customFields: Record<string, BlogCustomFieldValue> = {},
): string {
  return renderToStaticMarkup(
    <BlogCustomFieldsRenderer
      sections={sections}
      customFields={customFields}
      onChange={() => undefined}
      onUploadMedia={async () => undefined}
      onRemoveMedia={() => undefined}
      uploadingKeys={new Set()}
    />,
  );
}

function renderDisplay(
  sections: BlogFormSection[],
  values: Record<string, BlogCustomFieldValue>,
  audience: "admin" | "customer" = "admin",
): string {
  return renderToStaticMarkup(
    <BlogFormFieldsDisplay
      sections={sections}
      values={values}
      audience={audience}
      resolveMediaUrl={(url) => `/media/${url}`}
    />,
  );
}

describe("Blog custom field renderer parity", () => {
  it("renders the correct control for every supported field type", () => {
    const sections = [
      {
        id: "all-types",
        title: "All types",
        order: 1,
        fields: [
          field("f1", "short_text", "text"),
          field("f2", "email", "email"),
          field("f3", "article_url", "url"),
          field("f4", "long_text", "textarea"),
          field("f5", "formatted", "rich_text"),
          field("f6", "choice", "select", { validation: { options: "a|Alpha,b|Beta" } }),
          field("f7", "single_choice", "radio", { validation: { options: "yes|Yes,no|No" } }),
          field("f8", "consent", "checkbox"),
          field("f9", "multi", "multi_select", { validation: { options: "a|Alpha,b|Beta" } }),
          field("f10", "count", "number", {
            validation: { min: 1, max: 10, step: 2 },
          }),
          field("f11", "event_date", "date", {
            validation: { min: "2026-01-01", max: "2026-12-31" },
          }),
          field("f12", "event_time", "time"),
          field("f13", "labels", "tags"),
          field("f14", "images", "media_upload"),
          field("f15", "document", "file_upload"),
        ],
      },
    ];

    const markup = renderRenderer(sections, { labels: ["alpha"], consent: true });

    expect(markup).toContain('id="field-f1" type="text"');
    expect(markup).toContain('id="field-f2" type="email"');
    expect(markup).toContain('id="field-f3" type="url"');
    expect(markup).toContain('id="field-f4"');
    expect(markup).toContain("<textarea");
    expect(markup).toContain('contentEditable="true"');
    expect(markup).toContain('id="field-f6"');
    expect(markup).toContain("<select");
    expect(markup).toContain("Alpha");
    expect(markup).toContain('role="radiogroup"');
    expect(markup).toContain('id="field-f8" type="checkbox"');
    expect(markup).toContain('id="field-f10" type="number"');
    expect(markup).toContain('min="1" max="10" step="2"');
    expect(markup).toContain('id="field-f11" type="date"');
    expect(markup).toContain('min="2026-01-01" max="2026-12-31"');
    expect(markup).toContain('id="field-f12" type="time"');
    expect(markup).toContain('aria-label="Remove alpha"');
    expect(markup.match(/type="file"/g)).toHaveLength(2);
  });

  it("shows privileged badges only from visibility metadata with the shared classes", () => {
    const sections = [
      {
        id: "public",
        title: "Public",
        order: 1,
        fields: [field("f1", "public_note", "text")],
      },
      {
        id: "internal",
        title: "Internal",
        type: "admin_notes",
        visibility_scope: "admin_only",
        order: 2,
        fields: [field("f2", "internal_note", "text", { visibility_scope: "admin_only" })],
      },
    ];

    const markup = renderRenderer(sections);
    expect(markup).toContain(SECTION_BADGE_CLASS);
    expect(markup).toContain(FIELD_BADGE_CLASS);
    expect(markup.match(/Enterprise Admin Only/g)).toHaveLength(2);
    expect(markup).not.toContain("Customer-Visible");

    const publicOnly = renderRenderer([sections[0]]);
    expect(publicOnly).not.toContain("Enterprise Admin Only");
    expect(publicOnly).not.toContain("Customer-Visible");
  });

  it("renders only authored help text and placeholders", () => {
    const sections = [
      {
        id: "help",
        title: "Help",
        order: 1,
        fields: [
          field("f1", "generated", "select", {
            help_text: "Single line textual input for alphanumeric data",
            placeholder: "Choose an option from dropdown...",
          }),
          field("f2", "authored", "text", {
            help_text: " Use the number from the approval email. ",
            placeholder: " e.g. REF-123 ",
          }),
        ],
      },
    ];

    const markup = renderRenderer(sections);
    expect(markup).not.toContain("Single line textual input for alphanumeric data");
    expect(markup).not.toContain("Choose an option from dropdown...");
    expect(markup).toContain("Use the number from the approval email.");
    expect(markup).toContain('placeholder="e.g. REF-123"');
  });

  it("uses the same visibility rules and classes in read-only displays", () => {
    const sections = [
      {
        id: "public",
        title: "Public",
        order: 1,
        fields: [
          field("f1", "public_note", "text", { help_text: "Visible to readers." }),
          field("f2", "secret_note", "text", { visibility_scope: "admin_only" }),
          field("f3", "event_date", "date"),
        ],
      },
      {
        id: "internal",
        title: "Internal",
        type: "admin_notes",
        order: 2,
        fields: [field("f4", "editor_note", "text")],
      },
    ];
    const values = {
      public_note: "Visible",
      secret_note: "Restricted",
      editor_note: "Internal",
      event_date: "2026-11-18",
    };

    const adminMarkup = renderDisplay(sections, values, "admin");
    expect(adminMarkup).toContain("Restricted");
    expect(adminMarkup).toContain("Internal");
    expect(adminMarkup).toContain(SECTION_BADGE_CLASS);
    expect(adminMarkup).toContain(FIELD_BADGE_CLASS);
    expect(adminMarkup).toContain("18-11-2026");
    expect(adminMarkup).toContain("Visible to readers.");

    const customerValues = filterBlogCustomFieldValuesForAudience(sections, values, "customer");
    const customerMarkup = renderDisplay(sections, customerValues, "customer");
    expect(Object.keys(customerValues)).toEqual(["public_note", "event_date"]);
    expect(customerMarkup).toContain("Visible");
    expect(customerMarkup).not.toContain("Restricted");
    expect(customerMarkup).not.toContain("Internal");
    expect(customerMarkup).not.toContain("Enterprise Admin Only");
    expect(customerMarkup).not.toContain("Customer-Visible");
  });

  it("renders default system fields and custom fields seamlessly in configured order when systemForm is provided", () => {
    const sections = [
      {
        id: "core-section",
        title: "1. Main Article Details",
        order: 1,
        fields: [
          field("fld-title", "title", "text", { label: "Post Title", required: true }),
          field("fld-subtitle", "article_subtitle", "text", { label: "Article Subtitle", required: false }),
          field("fld-summary", "summary", "textarea", { label: "Post Summary" }),
        ],
      },
    ];

    const markup = renderToStaticMarkup(
      <BlogCustomFieldsRenderer
        sections={sections}
        customFields={{ article_subtitle: "Clinical Analysis" }}
        onChange={() => undefined}
        onUploadMedia={async () => undefined}
        onRemoveMedia={() => undefined}
        uploadingKeys={new Set()}
        systemForm={{
          type: "blog",
          title: "Longevity Protocol",
          summary: "Summary text",
          content: "<p>Content</p>",
          category: "cat-1",
          coverImageUrl: "https://example.com/cover.jpg",
          tags: "health,wellness",
        }}
        onSystemFormChange={() => undefined}
      />,
    );

    expect(markup).toContain("1. Main Article Details");
    expect(markup).toContain('value="Longevity Protocol"');
    expect(markup).toContain("Article Subtitle");
    expect(markup).toContain('value="Clinical Analysis"');
    expect(markup).toContain("Post Summary");
    // Verify that the title appears before subtitle and subtitle appears before summary in the rendered HTML string
    const titleIndex = markup.indexOf('value="Longevity Protocol"');
    const subtitleIndex = markup.indexOf('value="Clinical Analysis"');
    const summaryIndex = markup.indexOf("Post Summary");
    expect(titleIndex).toBeLessThan(subtitleIndex);
    expect(subtitleIndex).toBeLessThan(summaryIndex);
  });
});
