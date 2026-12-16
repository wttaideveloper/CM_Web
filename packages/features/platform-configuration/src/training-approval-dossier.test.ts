import { strict as assert } from "node:assert";
import { test } from "vitest";

import {
  normalizeTrainingApprovalCurriculum,
  normalizeTrainingApprovalRenderer,
  resolveTrainingApprovalCustomFields,
  trainingModerationNote,
} from "./training-approval-dossier.ts";

test("Custom fields follow historical section and field order", () => {
  const fields = resolveTrainingApprovalCustomFields(
    [
      { field_id: "field-b", value: "Yes" },
      { field_id: "field-a", value: "self_paced" },
    ],
    {
      sections: [
        {
          title: "Overview",
          fields: [
            { id: "field-a", key: "delivery", label: "Delivery", type: "select", options: [{ value: "self_paced", label: "Self-paced" }] },
            { id: "core-title", key: "title", label: "Title", type: "text" },
          ],
        },
        {
          title: "Custom Attributes",
          fields: [{ id: "field-b", key: "access", label: "Access", type: "radio", options: [{ value: "Yes", label: "Approved access" }] }],
        },
      ],
    },
  );

  assert.deepEqual(fields.map((field) => field.sectionTitle), ["Overview", "Custom Attributes"]);
  assert.deepEqual(fields.map((field) => field.label), ["Delivery", "Access"]);
  assert.deepEqual(fields.map((field) => field.value), ["Self-paced", "Approved access"]);
});

test("Unmatched custom values stay visible without displacing configured order", () => {
  const fields = resolveTrainingApprovalCustomFields(
    { legacy_code: "INV-42", field_a: "one" },
    { sections: [{ title: "Overview", fields: [{ id: "field_a", key: "field_a", label: "Field A", type: "text" }] }] },
  );
  assert.deepEqual(fields.map((field) => [field.sectionTitle, field.label, field.value]), [
    ["Overview", "Field A", "one"],
    ["Additional Configuration", "legacy_code", "INV-42"],
  ]);
});

test("Training renderer aliases map to read-only renderer categories", () => {
  assert.equal(normalizeTrainingApprovalRenderer("additional_images"), "image");
  assert.equal(normalizeTrainingApprovalRenderer("supporting-document"), "document");
  assert.equal(normalizeTrainingApprovalRenderer("Reference URL"), "url");
  assert.equal(normalizeTrainingApprovalRenderer("multi_select"), "tags");
  assert.equal(normalizeTrainingApprovalRenderer("rich_text"), "rich_text");
  assert.equal(normalizeTrainingApprovalRenderer("datetime"), "date_time");
  assert.equal(normalizeTrainingApprovalRenderer("Date Picker"), "date_time");
});

test("Moderation history reads every reviewer-note alias", () => {
  assert.equal(trainingModerationNote({ reason: "Original reason" }), "Original reason");
  assert.equal(trainingModerationNote({ last_admin_notes: "Add captions" }), "Add captions");
  assert.equal(trainingModerationNote({ admin_notes: "Fix audio" }), "Fix audio");
  assert.equal(trainingModerationNote({ notes: "Update price" }), "Update price");
  assert.equal(trainingModerationNote({}), null);
});

test("Curriculum normalization expands sessions, lessons, and lesson assets", () => {
  const sessions = normalizeTrainingApprovalCurriculum([
    {
      id: "session-1",
      title: "Orientation",
      lessons: [
        { id: "lesson-1", title: "Welcome", type: "video", scheduled_at: "2026-11-19T15:00:00", content_url: "/api/v1/trainings/upload/video-1", documents: [{ url: "/api/v1/trainings/upload/guide.pdf" }] },
        { id: "lesson-2", title: "The Hybrid Athlete Playbook: Longevity & PerformanceHeading 1Heading 2Cell 1Cell 2", type: "ebook", content: '{"ebook":{"pages":[{"title":"Page 1","content_html":" "}]}}' },
      ],
    },
  ]);

  assert.equal(sessions.length, 1);
  assert.equal(sessions[0]?.lessons[0]?.title, "Welcome");
  assert.equal(sessions[0]?.lessons[0]?.scheduledAt, "2026-11-19T15:00:00");
  assert.equal(sessions[0]?.lessons[0]?.videoUrl, "/api/v1/trainings/upload/video-1");
  assert.deepEqual(sessions[0]?.lessons[0]?.documents, ["/api/v1/trainings/upload/guide.pdf"]);
  assert.equal(sessions[0]?.lessons[1]?.title, "The Hybrid Athlete Playbook: Longevity & Performance");
});

test("Resolves exact UUID custom_values with section.label and published_version structure", () => {
  const fields = resolveTrainingApprovalCustomFields(
    [
      { field_id: "4bf61d67-67c4-42b7-893d-d4219d3dd819", value: "invigorate health" },
    ],
    {
      published_version: {
        sections: [
          {
            id: "sec-additional",
            label: "Additional Configuration",
            fields: [
              {
                id: "4bf61d67-67c4-42b7-893d-d4219d3dd819",
                key: "business",
                label: "Business",
                renderer: "text",
                value_type: "string",
              },
            ],
          },
        ],
      },
    },
  );

  assert.equal(fields.length, 1);
  assert.equal(fields[0]?.sectionTitle, "Additional Configuration");
  assert.equal(fields[0]?.label, "Business");
  assert.equal(fields[0]?.value, "invigorate health");
  assert.equal(fields[0]?.type, "text");
});

test("Resolves customValues key and unwraps nested value object", () => {
  const fields = resolveTrainingApprovalCustomFields(
    {
      customValues: [
        { field_id: "field-uuid-1", value: { value: "Nested Text" } },
      ],
    },
    {
      sections: [
        {
          label: "Custom Section",
          fields: [
            { id: "field-uuid-1", label: "Special Field", type: "text" },
          ],
        },
      ],
    },
  );

  assert.equal(fields.length, 1);
  assert.equal(fields[0]?.sectionTitle, "Custom Section");
  assert.equal(fields[0]?.label, "Special Field");
  assert.equal(fields[0]?.value, "Nested Text");
});
