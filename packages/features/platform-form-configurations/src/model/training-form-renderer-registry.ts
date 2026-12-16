import { trainingFormConfigurationCopy } from "../constants/training-form-configuration-copy";

/** Canonical Training renderer concepts, derived from the existing Training field-type copy. */
export type TrainingRendererConceptId = keyof typeof trainingFormConfigurationCopy.fieldTypes;

/** Frontend-only validation affordances supported by one canonical renderer concept. */
export interface TrainingRendererCapabilities {
  textLength: boolean;
  pattern: boolean;
  minMax: boolean;
  step: boolean;
  options: boolean;
  upload: boolean;
}

/** One canonical renderer concept shown in the Training builder. */
export interface TrainingRendererConcept {
  id: TrainingRendererConceptId;
  label: string;
  capabilities: TrainingRendererCapabilities;
}

const NO_VALIDATION: TrainingRendererCapabilities = { textLength: false, pattern: false, minMax: false, step: false, options: false, upload: false };

const CAPABILITIES: Record<TrainingRendererConceptId, TrainingRendererCapabilities> = {
  text: { ...NO_VALIDATION, textLength: true, pattern: true },
  rich_text: { ...NO_VALIDATION, textLength: true },
  textarea: { ...NO_VALIDATION, textLength: true, pattern: true },
  dropdown: { ...NO_VALIDATION, options: true },
  radio: { ...NO_VALIDATION, options: true },
  multi_select: { ...NO_VALIDATION, options: true },
  number: { ...NO_VALIDATION, minMax: true, step: true },
  date: { ...NO_VALIDATION, minMax: true, step: true },
  time: { ...NO_VALIDATION, minMax: true, step: true },
  url: { ...NO_VALIDATION, textLength: true, pattern: true },
  media_upload: { ...NO_VALIDATION, upload: true },
  file_upload: { ...NO_VALIDATION, upload: true },
  video: { ...NO_VALIDATION, upload: true },
  tags: NO_VALIDATION,
};

/**
 * Every identifier already accepted by the Training copy, FieldEditor, mapper,
 * and preview maps onto one canonical concept. Aliases remain writable so old
 * saved configurations continue to load and round-trip without data loss.
 */
const RENDERER_ALIASES: Readonly<Record<string, TrainingRendererConceptId>> = {
  text: "text",
  short_text: "text",
  text_input: "text",
  rich_text: "rich_text",
  rich_text_editor: "rich_text",
  textarea: "textarea",
  long_text: "textarea",
  dropdown: "dropdown",
  select: "dropdown",
  radio: "radio",
  radio_group: "radio",
  multi_select: "multi_select",
  checkbox: "multi_select",
  checkbox_group: "multi_select",
  multiselect: "multi_select",
  number: "number",
  date: "date",
  datetime: "date",
  time: "time",
  time_picker: "time",
  url: "url",
  reference_url: "url",
  media_upload: "media_upload",
  media: "media_upload",
  image_uploader: "media_upload",
  additional_images: "media_upload",
  file_upload: "file_upload",
  document_uploader: "file_upload",
  supporting_document: "file_upload",
  video: "video",
  video_input: "video",
  tags: "tags",
  tag_input: "tags",
};

/** Backend-preferred identifier for each canonical concept; unchanged from the existing mapper contract. */
const API_RENDERER_IDS: Readonly<Record<TrainingRendererConceptId, string>> = {
  text: "text",
  rich_text: "rich_text_editor",
  textarea: "textarea",
  dropdown: "select",
  radio: "radio_group",
  multi_select: "multi_select",
  number: "number",
  date: "date",
  time: "time_picker",
  url: "url",
  media_upload: "image_uploader",
  file_upload: "document_uploader",
  video: "video_input",
  tags: "tag_input",
};

/** Canonical Training renderer concepts in the order shown by the builder. */
export const trainingRendererConcepts: readonly TrainingRendererConcept[] = (Object.keys(trainingFormConfigurationCopy.fieldTypes) as TrainingRendererConceptId[]).map((id) => ({
  id,
  label: trainingFormConfigurationCopy.fieldTypes[id],
  capabilities: CAPABILITIES[id],
}));

/**
 * Normalizes any supported renderer identifier to its canonical concept.
 * Unknown identifiers are passed through so backend-added renderers still load.
 */
export function normalizeTrainingRenderer(renderer: string): string {
  const normalized = renderer.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return RENDERER_ALIASES[normalized] ?? normalized;
}

/** Returns validation affordances for a renderer identifier, or an empty set for backend-added renderers. */
export function getTrainingRendererCapabilities(renderer: string): TrainingRendererCapabilities {
  const conceptId = normalizeTrainingRenderer(renderer) as TrainingRendererConceptId;
  return CAPABILITIES[conceptId] ?? NO_VALIDATION;
}

/** Converts a canonical concept to the backend-preferred renderer identifier. */
export function toTrainingFormApiRenderer(renderer: string): string {
  const conceptId = normalizeTrainingRenderer(renderer) as TrainingRendererConceptId;
  return API_RENDERER_IDS[conceptId] ?? renderer;
}

/** Reports whether a renderer identifier belongs to one of the 14 canonical Training concepts. */
export function isCanonicalTrainingRenderer(renderer: string): renderer is TrainingRendererConceptId {
  return Boolean(CAPABILITIES[normalizeTrainingRenderer(renderer) as TrainingRendererConceptId]);
}
