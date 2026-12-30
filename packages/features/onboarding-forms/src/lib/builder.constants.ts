import type { BuilderFieldType } from "../types/builder.types";
import type { FieldType } from "../types/onboarding-form.types";

export const fieldTypes: readonly FieldType[] = [
  "text",
  "rich_text",
  "textarea",
  "dropdown",
  "radio",
  "checkbox",
  "multiselect",
  "number",
  "date",
  "time",
  "url",
  "image",
  "file",
  "video",
  "tags",
];

export const fieldTypeAliases: readonly FieldType[] = ["select", "media_upload", "file_upload"];
export const backendFieldTypes: readonly FieldType[] = [...fieldTypes, ...fieldTypeAliases];

export const enterpriseTypeOptions = [
  "Healthcare",
  "Fitness & Wellness",
  "Nutrition",
  "Mental Health",
  "Education",
  "Retail",
] as const;

export const registrationTypeOptions = [
  "Enterprise (Business)",
  "Individual (Professional)",
] as const;

export const quickAddFieldTypes: Array<{ label: string; type: FieldType }> = [
  { label: "Text Field", type: "text" },
  { label: "Rich Text", type: "rich_text" },
  { label: "Textarea", type: "textarea" },
  { label: "Dropdown", type: "dropdown" },
  { label: "Radio", type: "radio" },
  { label: "Checkbox", type: "checkbox" },
  { label: "Multi-select", type: "multiselect" },
  { label: "Number", type: "number" },
  { label: "Date", type: "date" },
  { label: "Time", type: "time" },
  { label: "URL", type: "url" },
  { label: "Image Upload", type: "image" },
  { label: "File Upload", type: "file" },
  { label: "Video Upload", type: "video" },
  { label: "Tags", type: "tags" },
];

export const createDraftStorageKey = "ihp:onboarding-forms:create:draft";
