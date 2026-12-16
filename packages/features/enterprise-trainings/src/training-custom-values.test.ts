import assert from "node:assert/strict";
import { test } from "vitest";

import { resolveTrainingFormVersionId, type TrainingFormConfig, type TrainingFormField, type TrainingFormSection } from "./training-form-config.service.ts";
import {
  buildTrainingCustomValuePayloadList,
  getTrainingCustomOtherText,
  hydrateConfiguredCustomValues,
  isTrainingConfiguredCustomValueField,
  isTrainingCustomOtherSelection,
  mergeTrainingCustomValuesForUpdate,
  resolveTrainingCustomOptionLabel,
  resolveTrainingCustomValuePayloadKey,
  resolveTrainingCustomValueSections,
  sanitizeTrainingCustomValues,
} from "./training-custom-values.ts";

function makeField(overrides: Partial<TrainingFormField> = {}): TrainingFormField {
  return {
    id: "field-uuid",
    key: "custom_focus",
    label: "Focus",
    type: "text",
    order: 0,
    source: "custom",
    ...overrides,
  };
}

function makeForm(fields: TrainingFormField[], title = "Custom Details"): TrainingFormConfig {
  const section: TrainingFormSection = { id: "section-1", title, order: 0, fields };
  return {
    id: "form-1",
    title: "Training form",
    status: "active",
    is_global: true,
    enterprise_ids: [],
    sections: [section],
  };
}

test("hydrates stored field_id values onto the id and every configured alias", () => {
  const form = makeForm([makeField({ apiKey: "legacy_focus", stable_key: "stable_focus" })]);
  const training = { custom_values: [{ field_id: "FIELD-UUID", value: "Gold" }] };

  assert.deepEqual(hydrateConfiguredCustomValues(training, form), {
    custom_focus: "Gold",
    "field-uuid": "Gold",
    legacy_focus: "Gold",
    stable_focus: "Gold",
    Focus: "Gold",
    focus: "Gold",
  });
});

test("hydration keeps the stored value rather than its display label", () => {
  const form = makeForm([makeField()]);
  const training = { custom_values: [{ field_id: "field-uuid", value: "gold", display_value: "Gold tier" }] };

  assert.equal(hydrateConfiguredCustomValues(training, form).custom_focus, "gold");
});

test("prefers the configured field label over an object-shaped stored key", () => {
  const form = makeForm([makeField({ label: "Business" })]);
  const sections = resolveTrainingCustomValueSections(
    { custom_values: { custom_focus: "invigorate health" } },
    form,
    "Additional Configuration",
  );

  assert.equal(sections[0]?.fields[0]?.label, "Business");
  assert.equal(sections[0]?.fields[0]?.value, "invigorate health");
});

test("resolves custom fields stored against field_id even when the backend omits source", () => {
  const form = makeForm([makeField({
    source: undefined,
    type: "select",
    configuredOptions: [
      { value: "focus_a", label: "Weight management", position: 0 },
      { value: "focus_b", label: "Sleep support", position: 1 },
    ],
  })]);
  const training = { custom_values: [{ field_id: "field-uuid", value: "focus_a" }] };

  const sections = resolveTrainingCustomValueSections(training, form, "");
  assert.equal(sections.length, 1);
  assert.equal(sections[0]?.title, "Custom Details");
  assert.equal(sections[0]?.fields[0]?.value, "Weight management");
});

test("keeps unmatched legacy custom values visible under the fallback section", () => {
  const form = makeForm([makeField()]);
  const training = { custom_values: [{ field_id: "orphan-id", label: "Legacy field", value: "Legacy value" }] };

  const sections = resolveTrainingCustomValueSections(training, form, "Additional Configuration");
  assert.equal(sections[0]?.title, "Additional Configuration");
  assert.equal(sections[0]?.fields[0]?.label, "Legacy field");
  assert.equal(sections[0]?.fields[0]?.value, "Legacy value");
});

test("maps comma-separated option values to their configured labels", () => {
  const options = [
    { value: "a", label: "Alpha", position: 0 },
    { value: "b", label: "Beta", position: 1 },
  ];
  assert.equal(resolveTrainingCustomOptionLabel("a,b", options), "Alpha, Beta");
});

test("serializes custom values under the immutable field id", () => {
  const form = makeForm([makeField({ key: "favorite_color", stable_key: "favorite_color_v1" })]);
  const field = form.sections[0]?.fields[0];
  assert.ok(field);
  assert.equal(resolveTrainingCustomValuePayloadKey(field), "field-uuid");

  const sanitized = sanitizeTrainingCustomValues(
    form.sections,
    { title: "Training" },
    {
      "Favorite Color": "blue",
      field_uuid: "blue",
      tags: "should be dropped",
      title: "should be dropped",
      unknown_field: "should be dropped",
    },
  );
  assert.deepEqual(sanitized, { "field-uuid": "blue" });
});

test("uses the exact stable key when a configured custom field has no id", () => {
  const form = makeForm([makeField({ id: "", key: "custom_focus", stable_key: "stable_focus_v1" })]);
  const field = form.sections[0]?.fields[0];
  assert.ok(field);
  assert.equal(resolveTrainingCustomValuePayloadKey(field), "stable_focus_v1");

  const sanitized = sanitizeTrainingCustomValues(form.sections, { title: "Training" }, { custom_focus: "blue" });
  assert.deepEqual(sanitized, { stable_focus_v1: "blue" });
});

test("builds custom_values entries from exact configured field UUIDs", () => {
  const businessField = makeField({ id: "business-uuid", key: "business", label: "Business" });
  const booleanField = makeField({ id: "boolean-uuid", key: "boolean_field", label: "Boolean" });
  const legacyField = makeField({ id: "legacy-uuid", key: "legacy_field", label: "Legacy", source: undefined });
  const coreField = makeField({ id: "title-uuid", key: "title", label: "Title", source: "core" });
  const missingIdField = makeField({ id: "", key: "missing_id", label: "Missing id" });

  assert.equal(isTrainingConfiguredCustomValueField(businessField), true);
  assert.equal(isTrainingConfiguredCustomValueField(legacyField), true);
  assert.equal(isTrainingConfiguredCustomValueField(coreField), false);

  assert.deepEqual(buildTrainingCustomValuePayloadList([
    { field: businessField, value: "invigorate health" },
    { field: booleanField, value: false },
    { field: legacyField, value: 0 },
    { field: coreField, value: "should be omitted" },
    { field: businessField, value: "" },
    { field: missingIdField, value: "should be omitted" },
  ]), [
    { field_id: "business-uuid", value: "invigorate health" },
    { field_id: "boolean-uuid", value: false },
    { field_id: "legacy-uuid", value: 0 },
  ]);
});

test("never quarantines core delivery, schedule, or pricing fields into custom_values", () => {
  for (const key of ["meeting_link", "meeting_provider", "delivery_instructions", "venue", "address", "delivery_mode", "price", "start_date"]) {
    const legacyCoreField = makeField({ id: `${key}-uuid`, key, label: key, source: "custom" });
    assert.equal(isTrainingConfiguredCustomValueField(legacyCoreField), false, key);
  }

  const aliasField = makeField({ id: "alias-uuid", key: "custom_link", apiKey: "meeting_link", source: "custom" });
  assert.equal(isTrainingConfiguredCustomValueField(aliasField), false);

  const genuineCustomField = makeField({ id: "notes-uuid", key: "custom_notes", source: "custom" });
  assert.equal(isTrainingConfiguredCustomValueField(genuineCustomField), true);
});

test("serializes custom Other free text under the canonical field id", () => {
  const form = makeForm([makeField({ key: "focus", type: "select" })]);
  const sanitized = sanitizeTrainingCustomValues(
    form.sections,
    { title: "Training" },
    { focus: "A new focus" },
  );

  assert.deepEqual(sanitized, { "field-uuid": "A new focus" });
});

test("detects and extracts custom Other selections", () => {
  const field = makeField({
    type: "select",
    configuredOptions: [{ value: "a", label: "Alpha", position: 0 }],
  });

  assert.equal(isTrainingCustomOtherSelection("__ihp_training_other_option__"), true);
  assert.equal(isTrainingCustomOtherSelection(["a", "__ihp_training_other_option__"]), true);
  assert.equal(getTrainingCustomOtherText(field, "__ihp_training_other_option__"), "");
  assert.equal(getTrainingCustomOtherText(field, "a"), null);
  assert.equal(getTrainingCustomOtherText(field, "A new focus"), "A new focus");
});

test("merges edit updates into stored custom values without dropping unrelated entries", () => {
  const training = {
    custom_values: [
      { field_id: "field-uuid", value: "old", display_value: "Old" },
      { field_id: "other-id", value: "keep" },
    ],
  };

  const merged = mergeTrainingCustomValuesForUpdate(training, {
    "field-uuid": "new",
    newly_configured: "added",
  }) as Array<Record<string, unknown>>;

  assert.deepEqual(merged, [
    { field_id: "field-uuid", key: "field-uuid", value: "new" },
    { field_id: "other-id", value: "keep" },
    { field_id: "newly_configured", key: "newly_configured", label: "newly_configured", value: "added" },
  ]);
});

test("resolves the Training form version from the active version, form id, then stored version", () => {
  assert.equal(resolveTrainingFormVersionId({ ...makeForm([]), version_id: "version-2" }, "stored-version"), "version-2");
  assert.equal(resolveTrainingFormVersionId({ ...makeForm([]), version_id: null }, "stored-version"), "form-1");
  assert.equal(resolveTrainingFormVersionId(null, "stored-version"), "stored-version");
  assert.equal(resolveTrainingFormVersionId(null), undefined);
});
