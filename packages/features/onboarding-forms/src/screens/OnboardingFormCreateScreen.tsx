"use client";

import {
  createOnboardingForm,
  OnboardingFormApiError,
  publishOnboardingForm,
  updateFormAssignments,
  updateOnboardingForm,
} from "../services/onboarding-form.service";
import type {
  CreateOnboardingFormPayload,
  FormAssignment,
  OnboardingFormDto,
  RegistrationType,
} from "../types/onboarding-form.types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DndContext, type DragEndEvent, closestCenter } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import SortableFieldCard from "../components/builder/SortableFieldCard";
import SortableSectionCard from "../components/builder/SortableSectionCard";
import AdvancedFieldSettings, { type AdvancedFieldDraft } from "../components/builder/AdvancedFieldSettings";
import { getCoreFields, getFieldTypes } from "../services/onboarding-form.service";
import { getOnboardingFormErrorMessage } from "../services/onboarding-form-errors";
import type { CoreFieldMetadata, OnboardingFormOption } from "../types/onboarding-form.types";
import type { BuilderOption } from "../types/builder.types";
import { backendFieldTypes, fieldTypes as canonicalFieldTypes, quickAddFieldTypes } from "../lib/builder.constants";
import { joinOptions, normalizeOptionItems, parseOptions } from "../lib/builder.helpers";
import { useTranslation } from "react-i18next";
import { type StudioMode } from "../components/studio/StudioHeader";
import {
  createStandardIndividualSections,
  mergeCoreFieldMetadata,
  STANDARD_INDIVIDUAL_CORE_FIELD_METADATA,
  STANDARD_INDIVIDUAL_FIELDS,
} from "../lib/individual-core-fields";
import ChipPicker from "../components/studio/ChipPicker";
import OptionRowEditor from "../components/studio/OptionRowEditor";
import IndividualFormPreview from "../components/studio/IndividualFormPreview";
import FormBuilderGuideModal from "../components/studio/FormBuilderGuideModal";
import IndividualInspectorDrawer, {
  type InspectorFieldDraft,
  type InspectorMode,
  type InspectorSectionValue,
} from "../components/studio/IndividualInspectorDrawer";

const fieldTypes = canonicalFieldTypes;
const enterpriseFieldTypes = [
  "text", "textarea", "email", "phone", "number", "url", "date", "dropdown", "checkbox", "file", "image",
] as const;
const enterpriseQuickAddFieldTypes = [
  { label: "Text Field", type: "text" as const },
  { label: "Email", type: "email" as const },
  { label: "Phone", type: "phone" as const },
  { label: "Dropdown", type: "dropdown" as const },
  { label: "File Upload", type: "file" as const },
  { label: "Web Link", type: "url" as const },
  { label: "Long Text", type: "textarea" as const },
  { label: "Date Picker", type: "date" as const },
  { label: "Checkbox", type: "checkbox" as const },
];
const assignmentFields: Array<{ key: keyof FormAssignment; label: string }> = [
  { key: "profession_codes", label: "professions" },
  { key: "country_codes", label: "countries" },
  { key: "specialty_codes", label: "specialties" },
];

const enterpriseTypeOptions = [
  "Healthcare",
  "Fitness & Wellness",
  "Nutrition",
  "Mental Health",
  "Education",
  "Retail",
] as const;

const registrationTypeOptions = [
  "Enterprise (Business)",
  "Individual (Professional)",
] as const;

type FieldType = (typeof backendFieldTypes)[number] | "email" | "phone";
type IndividualFieldType = (typeof backendFieldTypes)[number];
type FormStatus = "draft" | "in_review" | "published" | "retired" | "archived";
type PreviewScope = "section" | "full";

type FormField = {
  id: string;
  order: number;
  label: string;
  field_key: string;
  field_type: FieldType;
  placeholder: string;
  help_text: string;
  required: boolean;
  locked: boolean;
  visible: boolean;
  options: string[];
  optionItems?: BuilderOption[];
  source?: "core" | "custom";
  core_key?: string;
  stable_key?: string;
  validation?: AdvancedFieldDraft["validation"];
  composite_config?: { frontend_settings?: AdvancedFieldDraft["frontendSettings"] };
};

type FormSection = {
  id: string;
  stable_key?: string;
  title: string;
  order: number;
  fields: FormField[];
};

type FormSchema = {
  name: string;
  description: string;
  entity_type: "enterprise";
  enterprise_type: string | null;
  registration_type: RegistrationType;
  scope: string;
  assignment?: FormAssignment;
  status: FormStatus;
  sections: FormSection[];
};

type FieldDraft = {
  label: string;
  field_key: string;
  field_type: FieldType;
  placeholder: string;
  help_text: string;
  required: boolean;
  visible: boolean;
  optionsText: string;
  optionItems: BuilderOption[];
  source: "core" | "custom";
  core_key: string;
  validation: AdvancedFieldDraft["validation"];
  frontendSettings: AdvancedFieldDraft["frontendSettings"];
};

const draftStorageKey = "ihp:onboarding-forms:create:draft";

function emptyAssignment(): FormAssignment {
  return { profession_codes: [], country_codes: [], specialty_codes: [], domain_codes: [], pillar_codes: [] };
}

function isProtectedCoreField(_source: "core" | "custom", _coreKey: string): boolean {
  return false;
}

function hasUnsupportedIndividualRenderer(sections: FormSection[]): boolean {
  return sections.some((section) => section.fields.some((field) =>
    !backendFieldTypes.some((supported) => supported === field.field_type),
  ));
}

function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function slugifyFieldKey(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function getAllFieldKeys(sections: FormSection[]) {
  return new Set(
    sections.flatMap((section) => section.fields.map((field) => field.field_key).filter(Boolean)),
  );
}

function createUniqueFieldKey(baseValue: string, sections: FormSection[]) {
  const baseKey = slugifyFieldKey(baseValue) || "new_field";
  const existingKeys = getAllFieldKeys(sections);

  if (!existingKeys.has(baseKey)) {
    return baseKey;
  }

  let counter = 2;
  let nextKey = `${baseKey}_${counter}`;

  while (existingKeys.has(nextKey)) {
    counter += 1;
    nextKey = `${baseKey}_${counter}`;
  }

  return nextKey;
}

function supportsOptions(fieldType: FieldType) {
  return ["dropdown", "select", "checkbox", "radio", "multiselect"].includes(fieldType);
}

function moveItem<T>(items: T[], fromIndex: number, toIndex: number) {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }

  const next = [...items];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

function createFieldDraft(field?: FormField): FieldDraft {
  return {
    label: field?.label ?? "New Field",
    field_key: field?.field_key ?? "new_field",
    field_type: field?.field_type ?? "text",
    placeholder: field?.placeholder ?? "",
    help_text: field?.help_text ?? "",
    required: field?.required ?? false,
    visible: field?.visible ?? true,
    optionsText: field ? joinOptions(field.optionItems ?? field.options.map((value) => ({ value, label: value }))) : "",
    optionItems: field?.optionItems ?? field?.options.map((value) => ({ value, label: value })) ?? [],
    source: field?.source ?? "custom",
    core_key: field?.core_key ?? "",
    validation: field?.validation ?? {},
    frontendSettings: field?.composite_config?.frontend_settings ?? {},
  };
}

function createField(overrides: Partial<FormField>): FormField {
  return {
    id: createId(),
    order: 1,
    label: "New Field",
    field_key: "new_field",
    field_type: "text",
    placeholder: "",
    help_text: "",
    required: false,
    locked: false,
    visible: true,
    options: [],
    optionItems: [],
    ...overrides,
  };
}

function createSection(title: string, fields: FormField[] = []): FormSection {
  return {
    id: createId(),
    stable_key: `section_${createId()}`,
    title,
    order: 1,
    fields,
  };
}

function normalizeSections(sections: FormSection[]) {
  return sections.map((section, index) => ({
    ...section,
    order: index + 1,
  }));
}

function normalizeFields(fields: FormField[]) {
  return fields.map((field, index) => ({
    ...field,
    order: index + 1,
  }));
}

function findDuplicateFieldKey(sections: FormSection[]) {
  const seen = new Set<string>();

  for (const section of sections) {
    for (const field of section.fields) {
      const key = field.field_key.trim();
      if (!key) continue;

      if (seen.has(key)) {
        return key;
      }

      seen.add(key);
    }
  }

  return null;
}

function isBackendId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function toApiField(field: FormField, registrationType: RegistrationType) {
  if (registrationType === "individual") {
    const renderer = backendFieldTypes.find((supported) => supported === field.field_type);
    if (!renderer) throw new Error("Unsupported renderer for individual forms.");
    const individualField = {
      source: field.source ?? "custom",
      required: field.required,
      position: field.order,
      renderer,
      ...((field.optionItems ?? field.options.map((value) => ({ value, label: value }))).length
        ? { options: (field.optionItems ?? field.options.map((value) => ({ value, label: value }))).map((option, index) => ({ ...option, position: index + 1 } satisfies OnboardingFormOption)) }
        : {}),
      ...(field.source === "core"
        ? { core_key: field.core_key ?? field.field_key }
        : {
            stable_key: field.stable_key ?? field.field_key,
            label: field.label,
            ...(field.validation ? { validation: field.validation } : {}),
            ...(field.composite_config ? { composite_config: field.composite_config } : {}),
          }),
    };
    return field.id && isBackendId(field.id) ? { id: field.id, ...individualField } : individualField;
  }
  const payload = {
    label: field.label,
    field_key: field.field_key,
    field_type: field.field_type,
    placeholder: field.placeholder ?? "",
    help_text: field.help_text ?? "",
    required: field.required,
    locked: field.locked ?? false,
    visible: field.visible ?? true,
    order: field.order,
    options: field.optionItems?.map((option) => option.value) ?? field.options,
  };

  return field.id && isBackendId(field.id) ? { id: field.id, ...payload } : payload;
}

function toApiSection(section: FormSection, registrationType: RegistrationType) {
  if (registrationType === "individual") {
    return {
      stable_key: section.stable_key ?? (slugifyFieldKey(section.title) || `section_${section.order}`),
      label: section.title,
      position: section.order,
      fields: section.fields.map((field) => toApiField(field, registrationType)),
    };
  }
  const payload = {
    title: section.title,
    order: section.order,
    fields: section.fields.map((field) => toApiField(field, registrationType)),
  };

  return section.id && isBackendId(section.id) ? { id: section.id, ...payload } : payload;
}

function hydrateFields(
  fields: OnboardingFormDto["sections"][number]["fields"],
  fallbackFields: FormField[] = [],
): FormField[] {
  if (!fields.length) {
    return fallbackFields;
  }

  return fields.map((field, index) => {
    const optionItems = normalizeOptionItems(field.options);
    return {
      id: field.id ?? fallbackFields[index]?.id ?? createId(),
      order: field.position ?? field.order ?? index + 1,
      label: field.label ?? field.core_key ?? field.stable_key ?? `Field ${index + 1}`,
      field_key: field.field_key ?? field.stable_key ?? field.core_key ?? `field_${index + 1}`,
      field_type: field.renderer ?? field.field_type ?? "text",
      placeholder: field.placeholder ?? "",
      help_text: field.help_text ?? "",
      required: field.required,
      locked: field.locked ?? false,
      visible: field.visible ?? true,
      options: optionItems.map((option) => option.label),
      optionItems,
      source: field.source,
      core_key: field.core_key,
      stable_key: field.stable_key,
      validation: field.validation,
      composite_config: field.composite_config,
    };
  });
}

function hydrateSections(
  sections: OnboardingFormDto["sections"],
  fallbackSections: FormSection[] = [],
): FormSection[] {
  if (!sections.length) {
    return fallbackSections;
  }

  return sections.map((section, index) => {
    const fallbackSection = fallbackSections[index];

    return {
      id: section.id ?? fallbackSection?.id ?? createId(),
      stable_key: section.stable_key ?? fallbackSection?.stable_key,
      title: section.label ?? section.title ?? `Section ${index + 1}`,
      order: section.position ?? section.order ?? index + 1,
      fields: hydrateFields(section.fields, fallbackSection?.fields ?? []),
    };
  });
}

function toRegistrationTypeValue(
  value: (typeof registrationTypeOptions)[number],
): Exclude<RegistrationType, null> {
  return value === "Individual (Professional)" ? "individual" : "enterprise";
}

function toRegistrationTypeLabel(
  value: RegistrationType | undefined,
): (typeof registrationTypeOptions)[number] {
  return value === "individual" ? "Individual (Professional)" : "Enterprise (Business)";
}

function toEnterpriseTypeOption(value: string | null | undefined) {
  return enterpriseTypeOptions.includes(value as (typeof enterpriseTypeOptions)[number])
    ? (value as (typeof enterpriseTypeOptions)[number])
    : "Healthcare";
}

function buildFormPayload(
  form: FormSchema,
  status: FormStatus,
  enterpriseType: string | null,
  registrationType: (typeof registrationTypeOptions)[number],
): CreateOnboardingFormPayload {
  return {
    name: form.name,
    description: form.description,
    ...(toRegistrationTypeValue(registrationType) === "enterprise" ? { entity_type: form.entity_type } : {}),
    enterprise_type: toRegistrationTypeValue(registrationType) === "enterprise" ? enterpriseType : null,
    registration_type: toRegistrationTypeValue(registrationType),
    status,
    ...(toRegistrationTypeValue(registrationType) === "individual" ? { scope: form.scope } : {}),
    ...(toRegistrationTypeValue(registrationType) === "individual" && form.assignment ? { assignment: form.assignment } : {}),
    sections: form.sections.map((section) => toApiSection(section, toRegistrationTypeValue(registrationType))),
  };
}

function createDefaultForm(): FormSchema {
  return {
    name: "",
    description: "",
    entity_type: "enterprise",
    enterprise_type: "Healthcare",
    registration_type: "individual",
    scope: "global",
    assignment: emptyAssignment(),
    status: "draft",
    sections: createStandardIndividualSections(createId),
  };
}

function badgeClass(status: FormStatus) {
  return status === "draft" || status === "in_review"
    ? "bg-[#f1f4f3] text-[#6b7f79]"
    : "bg-[#e8f6ee] text-[#16825b]";
}

function fieldTypeLabel(fieldType: FieldType) {
  if (fieldType === "textarea") {
    return "Textarea";
  }

  if (fieldType === "dropdown") {
    return "Dropdown";
  }

  if (fieldType === "checkbox") {
    return "Checkbox";
  }

  if (fieldType === "radio") {
    return "Radio";
  }

  if (fieldType === "file") {
    return "File";
  }

  if (fieldType === "image") {
    return "Image";
  }

  return fieldType.toUpperCase();
}

function statusLabel(status: FormStatus) {
  if (status === "draft") {
    return "Draft";
  }

  return "Published";
}

function DragHandleIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none">
      <path d="M8 6h.01M16 6h.01M8 12h.01M16 12h.01M8 18h.01M16 18h.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function FieldTypeIcon({ fieldType }: { fieldType: FieldType }) {
  const accentClass =
    fieldType === "email"
      ? "bg-[#f3e8ff] text-[#9333ea]"
      : fieldType === "phone"
        ? "bg-[#e7f8ee] text-[#16a34a]"
        : fieldType === "dropdown"
          ? "bg-[#fff4e5] text-[#d97706]"
          : fieldType === "file" || fieldType === "image"
            ? "bg-[#ffe7e5] text-[#ef4444]"
            : fieldType === "url"
              ? "bg-[#e0f2fe] text-[#0284c7]"
              : fieldType === "textarea"
                ? "bg-[#ede9fe] text-[#6366f1]"
                : fieldType === "date"
                  ? "bg-[#fff1f2] text-[#f97316]"
                  : fieldType === "checkbox"
                    ? "bg-[#ecfeff] text-[#0891b2]"
                    : "bg-[#e8f1ee] text-[#2f6a5c]";

  return (
    <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${accentClass}`}>
      {fieldTypeLabel(fieldType).slice(0, 1)}
    </span>
  );
}

function SectionCard({
  section,
  isActive,
  onSelect,
  onDelete,
  children,
}: {
  section: FormSection;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const containsLockedFields = section.fields.some((field) => field.locked);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`w-full rounded-[24px] border bg-white text-left shadow-sm transition ${
        isActive ? "border-[#c6ddd3] ring-2 ring-[#e2efe8]" : "border-[#e1ebe6]"
      } ${isDragging ? "opacity-70" : ""}`}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect();
          }
        }}
        className="flex items-center justify-between gap-3 border-b border-[#edf3f0] px-4 py-3"
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#6c877f]"
            aria-label={`Drag ${section.title}`}
            onClick={(event) => event.stopPropagation()}
            {...attributes}
            {...listeners}
          >
            <DragHandleIcon />
          </button>
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-[#06201c]">{section.title}</p>
            <p className="mt-0.5 text-xs text-[#7f9d94]">{section.fields.length} field(s)</p>
          </div>
        </div>
        {!containsLockedFields ? (
          <button
            type="button"
            aria-label={`Delete ${section.title}`}
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            className="rounded-full p-2 text-sm font-semibold text-[#b42318] hover:bg-[#fff5f5]"
          >
            ×
          </button>
        ) : null}
      </div>
      <div className="px-4 py-4">{children}</div>
    </div>
  );
}

function FieldCard({
  field,
  onEdit,
  onDelete,
  onToggleRequired,
  isSelected = false,
}: {
  field: FormField;
  onEdit: () => void;
  onDelete: () => void;
  onToggleRequired: () => void;
  isSelected?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: field.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`rounded-2xl border px-4 py-3 transition hover:border-[#c6ddd3] ${
        isSelected ? "border-[#1f6a58] bg-[#f3f8f6] ring-1 ring-[#1f6a58]" : "border-[#e6eeea] bg-[#fbfdfc]"
      } ${
        isDragging ? "opacity-70" : ""
      }`}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#6c877f]"
          aria-label={`Drag ${field.label}`}
          {...attributes}
          {...listeners}
        >
          <DragHandleIcon />
        </button>
        <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <FieldTypeIcon fieldType={field.field_type} />
          <div className="min-w-0">
            <h4 className="truncate text-sm font-bold text-[#06201c]">{field.label}</h4>
            <p className="mt-0.5 text-xs text-[#7f9d94]">{fieldTypeLabel(field.field_type)}</p>
          </div>
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleRequired}
            className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${
              field.required ? "bg-[#ffe4e7] text-[#d92d20]" : "bg-[#f1ecff] text-[#6d5bd0]"
            }`}
          >
            {field.required ? "Required" : "Optional"}
          </button>
          {!field.locked ? (
            <button
              type="button"
              onClick={onDelete}
              className="rounded-full p-2 text-sm font-semibold text-[#b42318] hover:bg-[#fff5f5]"
            >
              ×
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function FieldControlPreview({ field }: { field: FormField }) {
  const options = field.options.length > 0 ? field.options : ["Option 1", "Option 2"];
  const commonInputClass =
    "h-12 w-full rounded-xl border border-[#d7e5df] bg-white px-3.5 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e]";
  const accentBorderClass = field.visible ? "border-[#d7e5df]" : "border-dashed border-[#cdded6]";

  return (
    <div className={`rounded-2xl border bg-[#f9fcfa] p-4 ${accentBorderClass}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#06201c]">
            {field.label}
            {field.required ? <span className="ml-1 text-[#b42318]">*</span> : null}
          </p>
        </div>
        {!field.visible ? (
          <span className="rounded-full bg-[#f1f4f3] px-2.5 py-1 text-[11px] font-bold text-[#6b7f79]">
            Hidden
          </span>
        ) : null}
      </div>

      {field.field_type === "textarea" ? (
        <textarea
          readOnly={Boolean(field.composite_config?.frontend_settings?.read_only)}
          placeholder={field.placeholder || "Textarea preview"}
          className="min-h-[96px] w-full rounded-xl border border-[#d7e5df] bg-white px-3.5 py-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e]"
        />
      ) : field.field_type === "dropdown" ? (
        <select disabled={Boolean(field.composite_config?.frontend_settings?.read_only)} className={commonInputClass}>
          <option>{field.placeholder || "Select an option"}</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : field.field_type === "radio" ? (
        <div className="space-y-3">
          {options.map((option, index) => (
            <label key={`${field.id}-${option}`} className="flex items-center gap-3 text-sm text-[#52736a]">
              <span className="flex h-4 w-4 items-center justify-center rounded-full border border-[#c6ddd3] bg-white">
                <span
                  className={`h-2 w-2 rounded-full ${index === 0 ? "bg-[#1f6a58]" : "bg-transparent"}`}
                />
              </span>
              <span>{option}</span>
            </label>
          ))}
        </div>
      ) : field.field_type === "checkbox" ? (
        <div className="space-y-3">
          {options.map((option) => (
            <label key={`${field.id}-${option}`} className="flex items-center gap-3 text-sm text-[#52736a]">
              <span className="flex h-4 w-4 items-center justify-center rounded border border-[#c6ddd3] bg-white">
                <span className="h-2 w-2 rounded-sm bg-[#1f6a58]" />
              </span>
              <span>{option}</span>
            </label>
          ))}
        </div>
      ) : field.field_type === "file" || field.field_type === "image" ? (
        <div className="rounded-xl border border-dashed border-[#c6ddd3] bg-white px-3.5 py-4 text-sm text-[#52736a]">
          <input
            readOnly={Boolean(field.composite_config?.frontend_settings?.read_only)}
            type="file"
            className="w-full text-sm text-[#52736a] file:mr-4 file:rounded-full file:border-0 file:bg-[#e8f6ee] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-[#16825b]"
          />
          <p className="mt-3 text-xs text-[#7f9d94]">File upload preview only.</p>
        </div>
      ) : (
        <input
          readOnly={Boolean(field.composite_config?.frontend_settings?.read_only)}
          type={field.field_type}
          placeholder={field.placeholder || `${field.label} preview`}
          className={commonInputClass}
        />
      )}

      {field.help_text ? <p className="mt-3 text-xs text-[#7f9d94]">{field.help_text}</p> : null}
    </div>
  );
}

export default function OnboardingFormCreatePage({
  apiBaseUrl,
}: {
  apiBaseUrl?: string;
}) {
  const router = useRouter();
  const { t } = useTranslation("onboardingForms");
  const requestOptions = { apiBaseUrl };
  const initialForm = useMemo(() => createDefaultForm(), []);
  const previewRef = useRef<HTMLElement | null>(null);
  const formNameRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState<FormSchema>(() => initialForm);
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify({
    form: initialForm,
    registrationType: "Individual (Professional)",
    enterpriseType: "Healthcare",
  }));
  const [activeSectionId, setActiveSectionId] = useState<string>(initialForm.sections[0]?.id ?? "");
  const [previewScope, setPreviewScope] = useState<PreviewScope>("section");
  const [studioMode, setStudioMode] = useState<StudioMode>("builder");
  const [previewPerspective, setPreviewPerspective] = useState<"applicant" | "admin">("applicant");
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [isFieldEditorOpen, setIsFieldEditorOpen] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [fieldDraft, setFieldDraft] = useState<FieldDraft>(() => createFieldDraft());
  const [inspectorMode, setInspectorMode] = useState<InspectorMode>("none");
  const [inspectorSectionDraft, setInspectorSectionDraft] = useState<InspectorSectionValue | null>(null);
  const [inspectorFieldDraft, setInspectorFieldDraft] = useState<InspectorFieldDraft | null>(null);
  const [quickAddOptionsError, setQuickAddOptionsError] = useState<string | null>(null);
  const [fieldPaletteSearch, setFieldPaletteSearch] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [assignmentConflict, setAssignmentConflict] = useState<string | null>(null);
  const [savedFormId, setSavedFormId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [coreFields, setCoreFields] = useState<CoreFieldMetadata[]>(STANDARD_INDIVIDUAL_CORE_FIELD_METADATA);
  const [availableFieldTypes, setAvailableFieldTypes] = useState<IndividualFieldType[]>([...fieldTypes]);
  const [discoveryWarning, setDiscoveryWarning] = useState(false);
  const [enterpriseType, setEnterpriseType] =
    useState<(typeof enterpriseTypeOptions)[number]>("Healthcare");
  const [registrationType, setRegistrationType] =
    useState<(typeof registrationTypeOptions)[number]>("Individual (Professional)");
  const isIndividualRegistration = registrationType === "Individual (Professional)";
  const activeSection = form.sections.find((section) => section.id === activeSectionId) ?? form.sections[0];
  const editingField =
    editingFieldId && activeSection
      ? activeSection.fields.find((field) => field.id === editingFieldId) ?? null
      : null;

  async function persistIndividualAssignments(formId: string, snapshot: FormSchema) {
    if (registrationType !== "Individual (Professional)" || snapshot.scope !== "selective") return;
    await updateFormAssignments(
      formId,
      {
        scope: snapshot.scope ?? "global",
        assignment: snapshot.assignment ?? {
          profession_codes: [],
          country_codes: [],
          specialty_codes: [],
          domain_codes: [],
          pillar_codes: [],
        },
      },
      requestOptions,
    );
  }

  useEffect(() => {
    if (notice) {
      const timer = window.setTimeout(() => setNotice(null), 2200);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [notice]);

  useEffect(() => {
    let cancelled = false;
    async function loadFieldMetadata() {
      const [typesResult, coreResult] = await Promise.allSettled([
        getFieldTypes({ apiBaseUrl }),
        getCoreFields({ apiBaseUrl }),
      ]);
      if (cancelled) return;
      const types = typesResult.status === "fulfilled"
        ? Array.isArray(typesResult.value) ? typesResult.value : typesResult.value.items
        : [];
      const knownTypes = types.map(({ renderer }) => renderer).filter((value): value is IndividualFieldType =>
        backendFieldTypes.some((supported) => supported === value),
      );
      if (knownTypes.length) setAvailableFieldTypes([...new Set(knownTypes)]);
      if (coreResult.status === "fulfilled") {
        const remote = Array.isArray(coreResult.value) ? coreResult.value : coreResult.value.items;
        setCoreFields(mergeCoreFieldMetadata(remote));
      }
      setDiscoveryWarning(typesResult.status === "rejected" || coreResult.status === "rejected");
    }
    void loadFieldMetadata();
    return () => { cancelled = true; };
  }, [apiBaseUrl]);

  useEffect(() => {
    if (quickAddOptionsError) {
      const timer = window.setTimeout(() => setQuickAddOptionsError(null), 2200);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [quickAddOptionsError]);

  useEffect(() => {
    if (form.sections.length > 0 && !form.sections.some((section) => section.id === activeSectionId)) {
      setActiveSectionId(form.sections[0].id);
    }
  }, [activeSectionId, form.sections]);

  function updateFormName(value: string) {
    setForm((current) => ({ ...current, name: value }));
  }

  function updateFormDescription(value: string) {
    setForm((current) => ({ ...current, description: value }));
  }

  function updateSelectedSectionTitle(value: string) {
    if (!activeSection) {
      return;
    }

    setForm((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === activeSection.id ? { ...section, title: value } : section,
      ),
    }));
  }

  function updateSections(nextSections: FormSection[]) {
    const normalizedSections = normalizeSections(nextSections);
    setForm((current) => ({ ...current, sections: normalizedSections }));
  }

  function addSection() {
    const newSection = createSection("New Section");
    setForm((current) => {
      const activeIndex = current.sections.findIndex((section) => section.id === activeSectionId);
      const nextSections = [...current.sections];
      const insertionIndex = activeIndex >= 0 ? activeIndex + 1 : nextSections.length;
      nextSections.splice(insertionIndex, 0, newSection);
      return { ...current, sections: normalizeSections(nextSections) };
    });
    setActiveSectionId(newSection.id);
  }

  function deleteSection(sectionId: string) {
    const targetSection = form.sections.find((section) => section.id === sectionId);

    if (!targetSection || targetSection.fields.some((field) => field.locked)) {
      return;
    }

    const targetIndex = form.sections.findIndex((section) => section.id === sectionId);
    const nextSections = form.sections.filter((section) => section.id !== sectionId);
    updateSections(nextSections);

    if (sectionId === activeSectionId) {
      const fallbackSection = nextSections[targetIndex - 1] ?? nextSections[targetIndex] ?? nextSections[0];
      setActiveSectionId(fallbackSection?.id ?? "");
    }
  }

  function duplicateSection(sectionId: string) {
    const sourceSection = form.sections.find((section) => section.id === sectionId);
    if (!sourceSection) return;
    const duplicated: FormSection = {
      id: createId(),
      title: `${sourceSection.title} (Copy)`,
      order: sourceSection.order + 1,
      fields: sourceSection.fields.map((field, index) => ({
        ...field,
        id: createId(),
        locked: false,
        source: "custom",
        core_key: undefined,
        field_key: createUniqueFieldKey(`${field.field_key}_copy`, form.sections),
        order: index + 1,
      })),
    };
    const sourceIndex = form.sections.findIndex((section) => section.id === sectionId);
    const nextSections = [...form.sections];
    nextSections.splice(sourceIndex + 1, 0, duplicated);
    updateSections(nextSections);
    setActiveSectionId(duplicated.id);
  }

  function handleSectionDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = form.sections.findIndex((section) => section.id === active.id);
    const newIndex = form.sections.findIndex((section) => section.id === over.id);

    if (oldIndex < 0 || newIndex < 0) {
      return;
    }

    updateSections(arrayMove(form.sections, oldIndex, newIndex));
  }

  function handleFieldDragEnd(sectionId: string, event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    setForm((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              fields: (() => {
                const oldIndex = section.fields.findIndex((field) => field.id === active.id);
                const newIndex = section.fields.findIndex((field) => field.id === over.id);

                if (oldIndex < 0 || newIndex < 0) {
                  return section.fields;
                }

                return normalizeFields(arrayMove(section.fields, oldIndex, newIndex));
              })(),
            }
          : section,
      ),
    }));
  }

  function selectSection(sectionId: string) {
    setActiveSectionId(sectionId);
    setIsFieldEditorOpen(false);
    setEditingFieldId(null);
    setFieldDraft(createFieldDraft());
    if (isIndividualRegistration) {
      const target = form.sections.find((s) => s.id === sectionId);
      if (target) {
        setInspectorSectionDraft({ id: target.id, title: target.title, fieldCount: target.fields.length });
        setInspectorFieldDraft(null);
        setInspectorMode("edit-section");
      }
    }
  }

  function openAddFieldPanelForSection(sectionId: string, nextFieldType: FieldType = fieldDraft.field_type) {
    setActiveSectionId(sectionId);
    setEditingFieldId(null);
    setFieldDraft((current) => ({
      ...createFieldDraft(),
      field_type: nextFieldType,
      label: current.field_type === nextFieldType ? current.label : fieldTypeLabel(nextFieldType),
      field_key: createUniqueFieldKey(`new_${nextFieldType}_field`, form.sections),
    }));
    if (isIndividualRegistration) {
      setInspectorSectionDraft(null);
      setInspectorFieldDraft(null);
      setInspectorMode("add-field");
    } else {
      setIsFieldEditorOpen(true);
    }
  }

  function openAddFieldPanel() {
    if (!activeSection) {
      setNotice(t("notices.addSectionFirst"));
      return;
    }

    openAddFieldPanelForSection(activeSection.id);
  }

  function openAddFieldPanelWithType(fieldType: FieldType) {
    if (!activeSection) {
      setNotice(t("notices.addSectionFirst"));
      return;
    }
    openAddFieldPanelForSection(activeSection.id, fieldType);
  }

  function openEditFieldPanel(sectionId: string, field: FormField) {
    setActiveSectionId(sectionId);
    setEditingFieldId(field.id);
    const nextDraft = createFieldDraft(field);
    setFieldDraft(nextDraft);
    if (isIndividualRegistration) {
      setInspectorSectionDraft(null);
      setInspectorFieldDraft({
        id: field.id,
        ...nextDraft,
        field_type: nextDraft.field_type as IndividualFieldType,
        locked: field.locked,
      });
      setInspectorMode("edit-field");
    } else {
      setIsFieldEditorOpen(true);
    }
  }

  function closeIndividualInspector() {
    setInspectorMode("none");
    setInspectorSectionDraft(null);
    setInspectorFieldDraft(null);
    setEditingFieldId(null);
  }

  function openFieldInInspector(sectionId: string, field: FormField) {
    setActiveSectionId(sectionId);
    setEditingFieldId(field.id);
    const nextDraft = createFieldDraft(field);
    setFieldDraft(nextDraft);
    setInspectorSectionDraft(null);
    setInspectorFieldDraft({
      id: field.id,
      ...nextDraft,
      field_type: nextDraft.field_type as IndividualFieldType,
      locked: field.locked,
    });
    setInspectorMode("edit-field");
  }

  function handleAddCoreField(coreKey: string) {
    const targetSection = activeSection;
    if (!targetSection) return;
    for (const sec of form.sections) {
      const existing = sec.fields.find((f) => (f.core_key ?? f.field_key) === coreKey);
      if (existing) {
        if (sec.id === targetSection.id) {
          openFieldInInspector(targetSection.id, existing);
          return;
        }
        const movedField: FormField = { ...existing, order: targetSection.fields.length + 1 };
        setForm((current) => ({
          ...current,
          sections: current.sections.map((s) => {
            if (s.id === sec.id) return { ...s, fields: normalizeFields(s.fields.filter((f) => f.id !== existing.id)) };
            if (s.id === targetSection.id) return { ...s, fields: normalizeFields([...s.fields, movedField]) };
            return s;
          }),
        }));
        openFieldInInspector(targetSection.id, movedField);
        return;
      }
    }

    const coreMeta = coreFields.find((item) => item.core_key === coreKey);
    const seed = STANDARD_INDIVIDUAL_FIELDS.find((item) => item.core_key === coreKey);
    const newField: FormField = {
      id: createId(),
      order: targetSection.fields.length + 1,
      label: coreMeta?.label ?? seed?.label ?? coreKey,
      field_key: coreKey,
      field_type: (coreMeta?.renderer as IndividualFieldType | undefined) ?? seed?.field_type ?? "text",
      placeholder: seed?.placeholder ?? "",
      help_text: seed?.help_text ?? "",
      required: seed?.required ?? Boolean(coreMeta?.required),
      locked: false,
      visible: true,
      options: [],
      optionItems: [],
      source: "core",
      core_key: coreKey,
      stable_key: coreKey,
      validation: seed?.validation,
    };
    setForm((current) => ({
      ...current,
      sections: current.sections.map((s) =>
        s.id === targetSection.id ? { ...s, fields: normalizeFields([...s.fields, newField]) } : s,
      ),
    }));
    openFieldInInspector(targetSection.id, newField);
  }

  function handleAddCustomField(input: { label: string; field_type: IndividualFieldType; required: boolean }) {
    const targetSection = activeSection;
    if (!targetSection) return;
    const key = createUniqueFieldKey(input.label, form.sections);
    const newField: FormField = {
      id: createId(),
      order: targetSection.fields.length + 1,
      label: input.label,
      field_key: key,
      field_type: input.field_type,
      placeholder: "",
      help_text: "",
      required: input.required,
      locked: false,
      visible: true,
      options: [],
      optionItems: [],
      source: "custom",
      stable_key: key,
    };
    setForm((current) => ({
      ...current,
      sections: current.sections.map((s) =>
        s.id === targetSection.id ? { ...s, fields: normalizeFields([...s.fields, newField]) } : s,
      ),
    }));
    openFieldInInspector(targetSection.id, newField);
  }

  function handleSaveInspectorSection() {
    if (!inspectorSectionDraft || !inspectorSectionDraft.title.trim()) return;
    setForm((current) => ({
      ...current,
      sections: current.sections.map((s) =>
        s.id === inspectorSectionDraft.id ? { ...s, title: inspectorSectionDraft.title.trim() } : s,
      ),
    }));
    closeIndividualInspector();
  }

  function handleSaveInspectorField() {
    if (!activeSection || !inspectorFieldDraft) return;
    const trimmedLabel = inspectorFieldDraft.label.trim();
    const trimmedKey = inspectorFieldDraft.field_key.trim();
    if (!trimmedLabel || !trimmedKey) return;
    const parsedOptions = supportsOptions(inspectorFieldDraft.field_type)
      ? (inspectorFieldDraft.optionItems.length ? inspectorFieldDraft.optionItems : parseOptions(inspectorFieldDraft.optionsText))
      : [];
    setForm((current) => ({
      ...current,
      sections: current.sections.map((s) =>
        s.id === activeSection.id
          ? {
              ...s,
              fields: s.fields.map((f) =>
                f.id === inspectorFieldDraft.id
                  ? {
                      ...f,
                      label: trimmedLabel,
                      field_key: trimmedKey,
                      field_type: inspectorFieldDraft.field_type,
                      placeholder: inspectorFieldDraft.placeholder.trim(),
                      help_text: inspectorFieldDraft.help_text.trim(),
                      required: inspectorFieldDraft.required,
                      visible: inspectorFieldDraft.visible,
                      options: parsedOptions.map((o) => o.value),
                      optionItems: parsedOptions,
                      validation: inspectorFieldDraft.validation,
                      composite_config: { frontend_settings: inspectorFieldDraft.frontendSettings },
                    }
                  : f,
              ),
            }
          : s,
      ),
    }));
    closeIndividualInspector();
  }

  function handleRemoveInspectorField() {
    if (!inspectorFieldDraft) return;
    deleteField(inspectorFieldDraft.id);
    closeIndividualInspector();
  }

  function deleteField(fieldId: string) {
    if (!activeSection) {
      return;
    }

    const targetField = activeSection.fields.find((field) => field.id === fieldId);

    if (!targetField || targetField.locked) {
      return;
    }

    setForm((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === activeSection.id
          ? { ...section, fields: normalizeFields(section.fields.filter((field) => field.id !== fieldId)) }
          : section,
      ),
    }));
  }

  function toggleFieldRequired(sectionId: string, fieldId: string) {
    setForm((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              fields: section.fields.map((field) =>
                field.id === fieldId ? { ...field, required: !field.required } : field,
              ),
            }
          : section,
      ),
    }));
  }

  function moveField(fieldId: string, direction: -1 | 1) {
    if (!activeSection) {
      return;
    }

    setForm((current) => ({
      ...current,
      sections: current.sections.map((section) => {
        if (section.id !== activeSection.id) {
          return section;
        }

        const fromIndex = section.fields.findIndex((field) => field.id === fieldId);
        const toIndex = fromIndex + direction;

        if (fromIndex < 0 || toIndex < 0 || toIndex >= section.fields.length) {
          return section;
        }

        return {
          ...section,
          fields: moveItem(section.fields, fromIndex, toIndex),
        };
      }),
    }));
  }

  function saveField() {
    if (!activeSection) {
      return;
    }

    const trimmedLabel = fieldDraft.label.trim();
    const trimmedFieldKey = fieldDraft.field_key.trim();
    const parsedOptions = supportsOptions(fieldDraft.field_type) ? parseOptions(fieldDraft.optionsText) : [];
    const protectedCoreField = isProtectedCoreField(fieldDraft.source, fieldDraft.core_key);

    if (!trimmedLabel || !trimmedFieldKey) {
      setNotice(t("notices.labelAndFieldKeyRequired"));
      return;
    }

    if (isIndividualRegistration && fieldDraft.source === "core" && !fieldDraft.core_key) {
      setNotice(t("notices.coreKeyRequired"));
      return;
    }

    if (
      registrationType !== "Individual (Professional)" &&
      !editingFieldId &&
      supportsOptions(fieldDraft.field_type) &&
      parsedOptions.length < 2
    ) {
      setQuickAddOptionsError(t("notices.minimumOptions"));
      return;
    }

    const nextField: FormField = {
      id: editingFieldId ?? createId(),
      order:
        editingFieldId
          ? activeSection.fields.find((field) => field.id === editingFieldId)?.order ??
            activeSection.fields.length + 1
          : activeSection.fields.length + 1,
      label: trimmedLabel,
      field_key: trimmedFieldKey || slugifyFieldKey(trimmedLabel),
      field_type: fieldDraft.field_type,
      placeholder: fieldDraft.placeholder.trim(),
      help_text: fieldDraft.help_text.trim(),
      required: fieldDraft.required,
      locked:
        editingFieldId
          ? activeSection.fields.find((field) => field.id === editingFieldId)?.locked ?? false
          : false,
      visible: protectedCoreField || fieldDraft.visible,
      options: parsedOptions.map((option) => option.label),
      optionItems: parsedOptions,
      source: fieldDraft.source,
      core_key: fieldDraft.source === "core" ? fieldDraft.core_key : undefined,
      validation: fieldDraft.validation,
      composite_config: { frontend_settings: protectedCoreField
        ? { ...fieldDraft.frontendSettings, visibility: undefined, content_visibility: "published" }
        : fieldDraft.frontendSettings },
    };

    setForm((current) => ({
      ...current,
      sections: current.sections.map((section) => {
        if (section.id !== activeSection.id) {
          return section;
        }

        const existingIndex = section.fields.findIndex((field) => field.id === nextField.id);
        if (existingIndex >= 0) {
          const nextFields = [...section.fields];
          nextFields[existingIndex] = nextField;
          return { ...section, fields: normalizeFields(nextFields) };
        }

        return { ...section, fields: normalizeFields([...section.fields, nextField]) };
      }),
    }));

    setIsFieldEditorOpen(false);
    setEditingFieldId(null);
    setFieldDraft(createFieldDraft());
    setQuickAddOptionsError(null);
  }

  function persistDraftLocally(snapshot: FormSchema) {
    try {
      window.localStorage.setItem(draftStorageKey, JSON.stringify(snapshot));
    } catch {
      // Local storage is optional in this prototype.
    }
  }

  async function saveDraft() {
    const snapshot = form;
    if (snapshot.sections.length === 0) {
      setNotice(t("notices.addSectionBeforeSaving"));
      return;
    }
    if (registrationType === "Individual (Professional)" && snapshot.scope === "selective" && !snapshot.assignment?.profession_codes.length) {
      setNotice(t("governance.professionRequired"));
      return;
    }
    if (registrationType === "Individual (Professional)" && hasUnsupportedIndividualRenderer(snapshot.sections)) {
      setNotice(t("fields.unsupportedRenderer"));
      return;
    }
    const duplicateKey = findDuplicateFieldKey(snapshot.sections);

    if (duplicateKey) {
      setNotice(t("notices.duplicateFieldKey", { key: duplicateKey }));
      return;
    }

    const payload = buildFormPayload(snapshot, "draft", enterpriseType, registrationType);
    setIsSaving(true);

    try {
      if (savedFormId === null) {
        const response = await createOnboardingForm(payload, requestOptions);
        setSavedFormId(response.id);
        setEnterpriseType(toEnterpriseTypeOption(response.enterprise_type));
        setRegistrationType(toRegistrationTypeLabel(response.registration_type));
        setForm((current) => ({
          ...current,
          name: response.name ?? current.name,
          description: response.description ?? current.description,
          enterprise_type: response.enterprise_type ?? current.enterprise_type,
          registration_type: response.registration_type ?? current.registration_type,
          status: response.status ?? "draft",
          sections: hydrateSections(response.sections, current.sections),
        }));
        persistDraftLocally({
          ...snapshot,
          status: response.status ?? "draft",
          sections: hydrateSections(response.sections, snapshot.sections),
        });
        await persistIndividualAssignments(response.id, snapshot);
        const savedForm: FormSchema = {
          ...snapshot,
          name: response.name ?? snapshot.name,
          description: response.description ?? snapshot.description,
          enterprise_type: response.enterprise_type ?? snapshot.enterprise_type,
          registration_type: response.registration_type ?? snapshot.registration_type,
          status: response.status ?? "draft",
          sections: hydrateSections(response.sections, snapshot.sections),
        };
        setSavedSnapshot(JSON.stringify({
          form: savedForm,
          registrationType: toRegistrationTypeLabel(savedForm.registration_type),
          enterpriseType: toEnterpriseTypeOption(savedForm.enterprise_type),
        }));
        setNotice(t("notices.draftSaved"));
        router.push("/onboarding-forms");
        return;
      }

      const response = await updateOnboardingForm(savedFormId, payload, requestOptions);
      setEnterpriseType(toEnterpriseTypeOption(response.enterprise_type));
      setRegistrationType(toRegistrationTypeLabel(response.registration_type));
      setForm((current) => ({
        ...current,
        enterprise_type: response.enterprise_type ?? current.enterprise_type,
        registration_type: response.registration_type ?? current.registration_type,
        status: response.status ?? current.status,
      }));
      persistDraftLocally({ ...snapshot, status: response.status ?? snapshot.status });
      await persistIndividualAssignments(savedFormId, snapshot);
      const savedForm: FormSchema = {
        ...snapshot,
        enterprise_type: response.enterprise_type ?? snapshot.enterprise_type,
        registration_type: response.registration_type ?? snapshot.registration_type,
        status: response.status ?? snapshot.status,
      };
      setSavedSnapshot(JSON.stringify({
        form: savedForm,
        registrationType: toRegistrationTypeLabel(savedForm.registration_type),
        enterpriseType: toEnterpriseTypeOption(savedForm.enterprise_type),
      }));
      setNotice(t("notices.draftUpdated"));
      router.push("/onboarding-forms");
    } catch (error) {
      if (error instanceof OnboardingFormApiError && error.status === 409 && error.code === "ASSIGNMENT_CONFLICT") {
        setAssignmentConflict(t("governance.assignmentConflict"));
        setNotice(null);
      } else {
        setAssignmentConflict(null);
        setNotice(getOnboardingFormErrorMessage(error, t));
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function publishForm() {
    const snapshot = form;
    if (snapshot.sections.length === 0) {
      setNotice(t("notices.addSectionBeforeSaving"));
      return;
    }
    if (registrationType === "Individual (Professional)" && snapshot.scope === "selective" && !snapshot.assignment?.profession_codes.length) {
      setNotice(t("governance.professionRequired"));
      return;
    }
    if (registrationType === "Individual (Professional)" && hasUnsupportedIndividualRenderer(snapshot.sections)) {
      setNotice(t("fields.unsupportedRenderer"));
      return;
    }
    const duplicateKey = findDuplicateFieldKey(snapshot.sections);

    if (duplicateKey) {
      setNotice(t("notices.duplicateFieldKey", { key: duplicateKey }));
      return;
    }

    const payload = buildFormPayload(snapshot, "draft", enterpriseType, registrationType);
    setIsPublishing(true);

    try {
      let nextSavedFormId = savedFormId;

      if (nextSavedFormId === null) {
        const createResponse = await createOnboardingForm(payload, requestOptions);
        nextSavedFormId = createResponse.id;
        setSavedFormId(createResponse.id);
        setEnterpriseType(toEnterpriseTypeOption(createResponse.enterprise_type));
        setRegistrationType(toRegistrationTypeLabel(createResponse.registration_type));
        setForm((current) => ({
          ...current,
          name: createResponse.name ?? current.name,
          description: createResponse.description ?? current.description,
          enterprise_type: createResponse.enterprise_type ?? current.enterprise_type,
          registration_type: createResponse.registration_type ?? current.registration_type,
          status: createResponse.status ?? "draft",
          sections: hydrateSections(createResponse.sections, current.sections),
        }));
        persistDraftLocally({
          ...snapshot,
          status: createResponse.status ?? "draft",
          sections: hydrateSections(createResponse.sections, snapshot.sections),
        });
        await persistIndividualAssignments(createResponse.id, snapshot);
      } else {
        const updateResponse = await updateOnboardingForm(nextSavedFormId, payload, requestOptions);
        setEnterpriseType(toEnterpriseTypeOption(updateResponse.enterprise_type));
        setRegistrationType(toRegistrationTypeLabel(updateResponse.registration_type));
        setForm((current) => ({
          ...current,
          enterprise_type: updateResponse.enterprise_type ?? current.enterprise_type,
          registration_type: updateResponse.registration_type ?? current.registration_type,
          status: updateResponse.status ?? current.status,
        }));
        persistDraftLocally({ ...snapshot, status: updateResponse.status ?? snapshot.status });
        await persistIndividualAssignments(nextSavedFormId, snapshot);
      }

      await publishOnboardingForm(nextSavedFormId, requestOptions);
      setForm((current) => ({ ...current, status: "published" }));
      persistDraftLocally({ ...snapshot, status: "published" });
      const savedForm: FormSchema = { ...snapshot, status: "published" };
      setSavedSnapshot(JSON.stringify({
        form: savedForm,
        registrationType,
        enterpriseType,
      }));
      setNotice(t("notices.formPublished"));
      router.push("/onboarding-forms");
    } catch (error) {
      if (error instanceof OnboardingFormApiError && error.status === 409 && error.code === "ASSIGNMENT_CONFLICT") {
        setAssignmentConflict(t("governance.assignmentConflict"));
        setNotice(null);
      } else {
        setAssignmentConflict(null);
        setNotice(getOnboardingFormErrorMessage(error, t));
      }
    } finally {
      setIsPublishing(false);
    }
  }

  function showPreview() {
    setPreviewScope("full");
    if (isIndividualRegistration) setStudioMode("preview");
    previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const previewSections = previewScope === "section" && activeSection ? [activeSection] : form.sections;
  const isDirty = JSON.stringify({ form, registrationType, enterpriseType }) !== savedSnapshot;
  const currentFieldList = activeSection?.fields ?? [];
  const requiredFieldsCount = form.sections.reduce(
    (total, section) => total + section.fields.filter((field) => field.required).length,
    0,
  );
  const totalFieldsCount = form.sections.reduce((total, section) => total + section.fields.length, 0);
  const optionalFieldsCount = totalFieldsCount - requiredFieldsCount;

  return (
    <>
      {isIndividualRegistration ? (
        <div className="space-y-2">
          <Link
            href="/onboarding-forms"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#52736a] transition hover:text-[#1f6a58]"
          >
            <span aria-hidden="true" className="text-lg leading-none">&larr;</span>
            {t("builder.backToForms")}
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-[#06201c]">
              {form.name || t("builder.individualTitle")}
            </h1>
            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${badgeClass(form.status)}`}>
              {statusLabel(form.status)}
            </span>
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7f9d94]">
                <span className="h-2 w-2 rounded-full bg-[#d97706]" aria-hidden="true" />
                {t("studio.unsaved")}
              </span>
            ) : null}
          </div>
          {assignmentConflict ? (
            <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-[#f0c8c4] bg-[#fff8f7] px-4 py-3 text-sm text-[#7a271a]">
              <span className="font-semibold">{assignmentConflict}</span>
              <button type="button" onClick={() => setAssignmentConflict(null)} className="shrink-0 font-bold text-[#52736a]" aria-label="Dismiss assignment conflict">×</button>
            </div>
          ) : null}
        </div>
      ) : (
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="space-y-1">
          <Link
            href="/onboarding-forms"
            className="inline-flex text-sm font-semibold text-[#52736a] hover:text-[#1f6a58]"
          >
            {t("builder.backToForms")}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold text-[#06201c] sm:text-3xl">
              {isIndividualRegistration ? t("builder.individualTitle") : "Registration Form Builder"}
            </h2>
            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${badgeClass(form.status)}`}>
              {statusLabel(form.status)}
            </span>
          </div>
          <p className="max-w-3xl text-sm text-[#52736a]">
            {isIndividualRegistration
              ? t("builder.individualDescription")
              : "Design the onboarding form enterprise owners fill out once when joining the platform."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={showPreview}
            className="inline-flex h-11 items-center justify-center rounded-full border border-[#cfe6d9] bg-white px-5 text-sm font-bold text-[#1f6a58] shadow-sm transition hover:bg-[#f4faf7]"
          >
            Preview Form
          </button>
          <button
            type="button"
            onClick={saveDraft}
            disabled={isSaving || isPublishing}
            className="h-11 rounded-full border border-[#cfe6d9] bg-white px-5 text-sm font-bold text-[#1f6a58] shadow-sm transition hover:border-[#b6d7c5] hover:bg-[#f4faf7] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? "Saving..." : isIndividualRegistration ? t("builder.saveDraft") : "Draft"}
          </button>
          <button
            type="button"
            onClick={publishForm}
            disabled={isSaving || isPublishing}
            className="inline-flex h-11 items-center justify-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#175245] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPublishing ? "Publishing..." : "Save & Publish"}
          </button>
        </div>
      </div>
      )}

      {isIndividualRegistration ? (
      <section className="mt-5 rounded-2xl border border-[#dfe9e4] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-[#06201c]">{t("studio.tabs.setup")}</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <label htmlFor="onboarding-form-name" className="text-sm font-semibold text-[#355a51]">
            {t("studio.formName")}
            <input
              id="onboarding-form-name"
              ref={formNameRef}
              type="text"
              value={form.name}
              onChange={(event) => updateFormName(event.target.value)}
              placeholder={t("studio.individualFormNamePlaceholder")}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#cfe0d8] bg-white px-3 text-sm font-normal text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
            />
          </label>

          <label htmlFor="onboarding-form-description" className="text-sm font-semibold text-[#355a51]">
            {t("builder.individualDescriptionLabel")} <span className="font-normal text-[#7f9d94]">(optional)</span>
            <textarea
              id="onboarding-form-description"
              value={form.description}
              onChange={(event) => updateFormDescription(event.target.value)}
              placeholder={t("studio.individualFormDescriptionPlaceholder")}
              className="mt-1.5 min-h-16 w-full resize-y rounded-lg border border-[#cfe0d8] bg-white px-3 py-2 text-sm font-normal text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
            />
          </label>

          <label className="text-sm font-semibold text-[#355a51] md:col-span-2">
            {t("governance.scope")}
            <select
              value={form.scope}
              onChange={(event) => setForm((current) => ({ ...current, scope: event.target.value }))}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#cfe0d8] bg-white px-3 text-sm font-normal text-[#06201c] outline-none focus:border-[#1f6a58]"
            >
              <option value="global">{t("governance.global")}</option>
              <option value="selective">{t("governance.selective")}</option>
            </select>
          </label>

          {form.scope === "selective" ? (
            <div className="grid gap-3 md:col-span-2 md:grid-cols-2">
              {assignmentFields.map(({ key, label }) => (
                <ChipPicker
                  key={key}
                  kind={key === "profession_codes" ? "professions" : key === "country_codes" ? "countries" : key === "specialty_codes" ? "specialties" : key === "domain_codes" ? "domains" : "pillars"}
                  label={t(`governance.${label}`)}
                  placeholder={t("governance.codeListHint")}
                  value={form.assignment?.[key] ?? []}
                  onChange={(values) => setForm((current) => ({
                    ...current,
                    assignment: { ...emptyAssignment(), ...current.assignment, [key]: values },
                  }))}
                />
              ))}
            </div>
          ) : null}
        </div>
      </section>
      ) : (
      <section className="relative mt-5 overflow-hidden border border-[#e1ebe6] bg-white shadow-sm rounded-[28px]">
        <div className="absolute left-0 right-0 top-0 h-1.5 bg-[#1f6a58]" />
        <div className="px-5 pb-0 pt-6">
          <div className={`grid gap-5 ${isIndividualRegistration ? "grid-cols-1" : "xl:grid-cols-[minmax(0,1fr)_300px_150px]"}`}>
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="onboarding-form-name"
                  className={`block font-bold text-[#7f9d94] ${isIndividualRegistration ? "text-sm" : "text-[11px] uppercase tracking-[0.16em]"}`}
                >
                  {isIndividualRegistration ? t("studio.formName") : "FORM NAME *"}
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id="onboarding-form-name"
                    ref={formNameRef}
                    type="text"
                    value={form.name}
                    onChange={(event) => updateFormName(event.target.value)}
                    placeholder={isIndividualRegistration ? t("studio.individualFormNamePlaceholder") : undefined}
                    className={isIndividualRegistration
                      ? "mt-2 h-12 w-full min-w-0 rounded-xl border border-[#d7e5df] bg-white px-4 text-base font-semibold text-[#12483d] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                      : "mt-2 w-full min-w-0 border-0 bg-transparent p-0 text-[21px] font-bold leading-tight text-[#12483d] outline-none shadow-none ring-0 placeholder:text-[#8ca69e] focus:border-transparent focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0"}
                  />
                  {!isIndividualRegistration ? (
                  <button
                    type="button"
                    onClick={() => formNameRef.current?.focus()}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#d7e5df] bg-white text-[#52736a] shadow-sm transition hover:bg-[#f4faf7]"
                    aria-label="Edit form name"
                  >
                    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 20h9"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  ) : null}
                </div>
              </div>

              <div>
                <label htmlFor="onboarding-form-description" className="block text-sm font-semibold text-[#52736a]">
                  {isIndividualRegistration
                    ? t("builder.individualDescriptionLabel")
                    : "Description (shown to Enterprise Owners)"}
                </label>
                <textarea
                  id="onboarding-form-description"
                  value={form.description}
                  onChange={(event) => updateFormDescription(event.target.value)}
                  placeholder={isIndividualRegistration ? t("studio.individualFormDescriptionPlaceholder") : undefined}
                  className={isIndividualRegistration
                    ? "mt-2 min-h-24 w-full resize-y rounded-xl border border-[#d7e5df] bg-white px-3.5 py-3 text-sm leading-5 text-[#06201c] outline-none focus:border-[#1f6a58] focus:ring-0"
                    : "mt-2 min-h-[54px] w-full resize-none rounded-2xl border border-[#d7e5df] bg-[#f8fbf9] px-3.5 py-2.5 text-sm leading-5 text-[#06201c] outline-none focus:border-[#1f6a58] focus:ring-0"}
                />
              </div>
            </div>

            <div className="space-y-4">
              {registrationType === "Enterprise (Business)" ? <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#7f9d94]">ENTERPRISE TYPE *</p>
                <select
                  value={enterpriseType}
                  onChange={(event) =>
                    setEnterpriseType(event.target.value as (typeof enterpriseTypeOptions)[number])
                  }
                  className="mt-2 h-12 w-full rounded-2xl border border-[#d7e5df] bg-[#f3f8f6] px-4 text-[15px] font-bold text-[#06201c] outline-none focus:border-[#1f6a58] focus:ring-0"
                >
                  {enterpriseTypeOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div> : null}

              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#7f9d94]">PROVIDER TYPE *</p>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  {[
                    {
                      label: "Enterprise",
                      value: "Enterprise (Business)" as const,
                    },
                    {
                      label: "Individual",
                      value: "Individual (Professional)" as const,
                    },
                  ].map((option) => {
                    const active = registrationType === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => {
                          if (!isDirty) {
                            setSavedSnapshot(JSON.stringify({
                              form,
                              registrationType: option.value,
                              enterpriseType,
                            }));
                          }
                          setRegistrationType(option.value);
                        }}
                        className={`flex h-12 items-center justify-center rounded-2xl border px-4 text-sm font-bold shadow-sm transition ${
                          active
                            ? "border-[#1f6a58] bg-[#1f6a58] text-white"
                            : "border-[#d7e5df] bg-white text-[#355a51] hover:bg-[#f8fbf9]"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {!isIndividualRegistration ? <div className="min-w-[140px] rounded-[22px] border border-[#e1ebe6] bg-[#f7faf8] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#7f9d94]">SUMMARY</p>
              <div className="mt-2 divide-y divide-[#edf3f0] text-sm">
                {[
                  { label: "Sections", value: form.sections.length },
                  { label: "Total Fields", value: totalFieldsCount },
                  { label: "Required", value: requiredFieldsCount },
                  { label: "Optional", value: optionalFieldsCount },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-3 py-1.5">
                    <span className="text-[#52736a]">{item.label}</span>
                    <span
                      className={`text-base font-bold ${
                        item.label === "Required" ? "text-[#b42318]" : item.label === "Optional" ? "text-[#16825b]" : "text-[#12483d]"
                      }`}
                    >
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div> : null}
          </div>
        </div>

      </section>
      )}

      {(!isIndividualRegistration) ? (
      <section className="mt-5 rounded-[28px] border border-[#bfd6ff] bg-[#eef5ff] p-6 shadow-sm">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div>
            <p className="text-sm font-bold text-[#1c4ed8]">
              {isIndividualRegistration
                ? t("builder.individualExplainerTitle")
                : "Form Builder — What it is"}
            </p>
            <p className="mt-3 text-sm leading-7 text-[#33558d]">
              {isIndividualRegistration
                ? t("builder.individualExplainerDescription")
                : <>
                    Controls the <span className="font-semibold text-[#1c4ed8]">registration / onboarding wizard</span>{" "}
                    that an Enterprise Owner fills out one time when first signing up. Think of it as the job application
                    form used to collect, verify, and approve the enterprise before it goes live.
                  </>}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(isIndividualRegistration
                ? [
                    t("builder.individualExampleProfile"),
                    t("builder.individualExampleCredentials"),
                    t("builder.individualExampleSpecialty"),
                    t("builder.individualExamplePractice"),
                    t("builder.individualExampleDocuments"),
                  ]
                : ["Hospital Name", "Upload Medical License", "GST Certificate", "Departments Offered", "Google Maps Link"]
              ).map((item) => (
                <span
                  key={item}
                  className="rounded-full bg-[#dce9ff] px-3 py-1 text-xs font-semibold text-[#1c4ed8]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-3 text-sm text-[#33558d]">
            {(isIndividualRegistration
              ? [
                  t("builder.individualGuidanceApply"),
                  t("builder.individualGuidanceReview"),
                  t("builder.individualGuidanceSections"),
                  t("builder.individualGuidanceVersion"),
                ]
              : [
                  "Runs once — only during enterprise signup / setup",
                  "Drives approval — admin reviews this form before activating",
                  "Sections & ordering — drag and reorder the whole wizard",
                  "Not the same as Dynamic Attributes — those are post-signup metadata fields on listings",
                ]
            ).map((item) => (
              <div key={item} className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-bold text-[#1c4ed8]">
                  ✓
                </span>
                <p>{item}</p>
              </div>
            ))}
            <div className="rounded-2xl bg-[#dfeaff] px-4 py-3 text-sm text-[#1c4ed8]">
              {isIndividualRegistration
                ? t("builder.individualAnalogy")
                : <>
                    <span className="font-semibold">Analogy:</span> A job application form — filled once, used to screen
                    and approve the applicant.
                  </>}
            </div>
          </div>
        </div>
      </section>
      ) : null}

      {(!isIndividualRegistration || studioMode === "builder" || studioMode === "preview") ? (
      <>
      {notice ? (
        <p className="mt-5 rounded-2xl border border-[#cfe6d9] bg-[#f1f8f4] px-4 py-3 text-sm font-medium text-[#16644f]">
          {notice}
        </p>
      ) : null}
      {discoveryWarning ? <p role="status" className="mt-3 text-sm text-[#8a5a00]">{t("discovery.unavailable")}</p> : null}

      {isIndividualRegistration ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border border-b-0 border-[#dfe9e4] bg-[#f7fbf8] px-4 pt-4">
          <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-[#52736a]">{t("studio.formStructure")}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("studio.tabs.label")}>
              <button
                type="button"
                aria-pressed={studioMode !== "preview"}
                onClick={() => setStudioMode("builder")}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                  studioMode !== "preview" ? "bg-[#1f6a58] text-white" : "bg-[#eef6f2] text-[#1f6a58]"
                }`}
              >
                {t("studio.tabs.builder")}
              </button>
              <button
                type="button"
                aria-pressed={studioMode === "preview"}
                onClick={() => setStudioMode("preview")}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                  studioMode === "preview" ? "bg-[#1f6a58] text-white" : "bg-[#eef6f2] text-[#1f6a58]"
                }`}
              >
                {t("studio.tabs.preview")}
              </button>
            </div>
            <FormBuilderGuideModal />
          </div>
          {studioMode !== "preview" ? (
            <p className="w-full rounded-lg bg-white px-3 py-2 text-sm text-[#52736a]">
              {t("studio.formStructureDescription")}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className={`grid gap-5 ${isIndividualRegistration ? "mt-0 grid-cols-1 rounded-b-2xl border border-t-0 border-[#dfe9e4] bg-[#f7fbf8] p-4" : "mt-5 xl:grid-cols-[280px_minmax(0,1fr)]"} ${isIndividualRegistration && studioMode !== "preview" && inspectorMode !== "none" ? "lg:pr-[420px]" : ""}`}>
        <aside
          role="dialog"
          aria-modal="false"
          aria-label={t("studio.fieldEditor")}
          className={isIndividualRegistration
            ? "hidden"
            : "space-y-5 xl:sticky xl:top-24 xl:self-start xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto xl:overflow-x-hidden"}>
            {!isIndividualRegistration ? (
            <section className="rounded-[22px] border border-[#e1ebe6] bg-white p-4 shadow-sm">
            <h3 className="text-base font-bold text-[#06201c]">Add Field Types</h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {enterpriseQuickAddFieldTypes.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => openAddFieldPanelWithType(item.type)}
                  className={`rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                    fieldDraft.field_type === item.type && isFieldEditorOpen
                      ? "border border-[#2e6a5b] bg-[#2e6a5b] text-white"
                      : "border border-[#e1ebe6] bg-[#f8fbf9] text-[#355a51] hover:bg-[#eef6f2]"
                  }`}
                >
                  {t(`fields.fieldTypes.${item.type}`)}
                </button>
              ))}
              </div>
            </section>
            ) : null}

            <section className="rounded-[24px] border border-[#e1ebe6] bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7f9d94]">
                    {isIndividualRegistration ? t("studio.fieldProperties") : "FIELD PROPERTIES"}
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-[#06201c]">
                    {editingField ? t("studio.editField") : isIndividualRegistration ? t("studio.addField") : "Field Properties"}
                  </h3>
                </div>
                {editingField || (isIndividualRegistration && isFieldEditorOpen) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsFieldEditorOpen(false);
                      setEditingFieldId(null);
                      setFieldDraft(createFieldDraft());
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-base font-semibold text-[#52736a] hover:bg-[#f4faf7]"
                    aria-label={t("studio.closeFieldEditor")}
                  >
                    ×
                  </button>
                ) : (
                  <span className="rounded-full bg-[#f1f8f4] px-2 py-0.5 text-[11px] font-bold text-[#16825b]">
                    Ready
                  </span>
                )}
              </div>

              {editingField || (isIndividualRegistration && isFieldEditorOpen) ? (
                <div className="mt-3 space-y-3">
                  <div className="flex items-center gap-3 rounded-2xl border border-[#e1ebe6] bg-[#f8fbf9] p-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                      <FieldTypeIcon fieldType={fieldDraft.field_type} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-[#06201c]">
                        {fieldDraft.label || "Selected Field"}
                      </p>
                      <p className="mt-0.5 text-xs text-[#7f9d94]">
                        {fieldTypeLabel(fieldDraft.field_type)}
                      </p>
                    </div>
                  </div>

                  <label className="block">
                    <span className="mb-1.5 inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#7f9d94]">
                      Label
                    </span>
                    <input
                      type="text"
                      value={fieldDraft.label}
                      onChange={(event) => {
                        const nextLabel = event.target.value;
                        setFieldDraft((current) => ({
                          ...current,
                          label: nextLabel,
                          field_key: current.field_key,
                        }));
                      }}
                      className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                    />
                  </label>

                  {isIndividualRegistration ? (
                    <label className="block">
                      <span className="mb-1.5 inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#7f9d94]">
                        {t("fields.fieldKey")}
                      </span>
                      <input
                        type="text"
                        value={fieldDraft.field_key}
                        onChange={(event) =>
                          setFieldDraft((current) => ({ ...current, field_key: event.target.value }))
                        }
                        className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                      />
                    </label>
                  ) : null}

                  {registrationType === "Individual (Professional)" ? (
                    <>
                      <label className="block text-xs font-semibold text-[#52736a]">{t("fields.source")}
                        <select value={fieldDraft.source} onChange={(event) => setFieldDraft((current) => ({ ...current, source: event.target.value as "core" | "custom" }))}
                          className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
                          <option value="custom">{t("fields.custom")}</option>
                          <option value="core">{t("fields.core")}</option>
                        </select>
                      </label>
                      {fieldDraft.source === "core" ? (
                        <label className="block text-xs font-semibold text-[#52736a]">{t("fields.coreKey")}
                          <select value={fieldDraft.core_key} onChange={(event) => {
                            const coreField = coreFields.find((item) => item.core_key === event.target.value);
                            const standardSeed = STANDARD_INDIVIDUAL_FIELDS.find((item) => item.core_key === event.target.value);
                            setFieldDraft((current) => ({
                              ...current,
                              core_key: event.target.value,
                              field_key: event.target.value,
                              label: coreField?.label ?? standardSeed?.label ?? current.label,
                              field_type: (coreField?.renderer as FieldType | undefined) ?? standardSeed?.field_type ?? current.field_type,
                              placeholder: standardSeed?.placeholder ?? current.placeholder,
                              help_text: standardSeed?.help_text ?? current.help_text,
                              required: standardSeed?.required ?? current.required,
                            }));
                          }} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
                            <option value="">—</option>
                            {coreFields.map((item) => <option key={item.core_key} value={item.core_key}>{item.label ?? item.core_key}</option>)}
                          </select>
                        </label>
                      ) : null}
                    </>
                  ) : null}

                  <label className="block">
                    <span className="mb-1.5 inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#7f9d94]">
                      Field Type
                    </span>
                    <select
                      value={fieldDraft.field_type}
                      onChange={(event) =>
                        setFieldDraft((current) => ({
                          ...current,
                          field_type: event.target.value as FieldType,
                        }))
                      }
                      className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] outline-none focus:border-[#1f6a58]"
                    >
                      {[...new Set([...(registrationType === "Individual (Professional)" ? availableFieldTypes : enterpriseFieldTypes), fieldDraft.field_type])].map((fieldType) => (
                        <option key={fieldType} value={fieldType}>
                          {t(`fields.fieldTypes.${fieldType}`, { defaultValue: fieldTypeLabel(fieldType) })}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#7f9d94]">
                      {t("fields.placeholder")}
                    </span>
                    <input
                      type="text"
                      value={fieldDraft.placeholder}
                      onChange={(event) =>
                        setFieldDraft((current) => ({ ...current, placeholder: event.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#7f9d94]">
                      Help Text
                    </span>
                    <textarea
                      value={fieldDraft.help_text}
                      onChange={(event) =>
                        setFieldDraft((current) => ({ ...current, help_text: event.target.value }))
                      }
                      className="min-h-[64px] w-full resize-none rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 py-2.5 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                    />
                  </label>

                  <div className="grid gap-2">
                    <label className="flex items-center gap-2.5 rounded-2xl border border-[#e1ebe6] bg-[#fbfdfc] p-3 text-sm font-semibold text-[#06201c]">
                      <input
                        type="checkbox"
                        checked={fieldDraft.required}
                        onChange={(event) =>
                          setFieldDraft((current) => ({ ...current, required: event.target.checked }))
                        }
                        className="h-3.5 w-3.5 rounded border-[#c6ddd3] text-[#1f6a58] focus:ring-[#1f6a58]"
                      />
                      Required
                    </label>
                    {!isProtectedCoreField(fieldDraft.source, fieldDraft.core_key) ? (
                      <label className="flex items-center gap-2.5 rounded-2xl border border-[#e1ebe6] bg-[#fbfdfc] p-3 text-sm font-semibold text-[#06201c]">
                        <input type="checkbox" checked={fieldDraft.visible}
                          onChange={(event) => setFieldDraft((current) => ({ ...current, visible: event.target.checked }))}
                          className="h-3.5 w-3.5 rounded border-[#c6ddd3] text-[#1f6a58] focus:ring-[#1f6a58]" />
                        Visible
                      </label>
                    ) : null}
                  </div>

                  {supportsOptions(fieldDraft.field_type) ? (
                    <label className="block">
                      <span className="mb-1.5 inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#7f9d94]">
                        Options
                        <span className="ml-2 text-[11px] font-medium text-[#7f9d94]">
                          {t("fields.optionsHint")}
                        </span>
                      </span>
                      {isIndividualRegistration ? (
                        <OptionRowEditor
                          options={fieldDraft.optionItems}
                          onChange={(options) => setFieldDraft((current) => ({
                            ...current,
                            optionItems: options,
                            optionsText: joinOptions(options),
                          }))}
                        />
                      ) : (
                        <textarea
                          rows={3}
                          value={fieldDraft.optionsText}
                          onChange={(event) =>
                            setFieldDraft((current) => ({
                              ...current,
                              optionsText: event.target.value,
                              optionItems: parseOptions(event.target.value),
                            }))
                          }
                          placeholder={t("fields.optionsPlaceholder")}
                          className="min-h-20 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 py-2 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                        />
                      )}
                    </label>
                  ) : null}
                  {registrationType === "Individual (Professional)" && !isProtectedCoreField(fieldDraft.source, fieldDraft.core_key) ? (
                    <AdvancedFieldSettings fieldType={fieldDraft.field_type} value={{ validation: fieldDraft.validation, frontendSettings: fieldDraft.frontendSettings }}
                      onChange={(value) => setFieldDraft((current) => ({ ...current, ...value }))} />
                  ) : null}

                  <div className="flex flex-wrap gap-2.5">
                    {editingField && !editingField.locked ? (
                      <button
                        type="button"
                        onClick={() => {
                          deleteField(editingField.id);
                          setIsFieldEditorOpen(false);
                          setEditingFieldId(null);
                          setFieldDraft(createFieldDraft());
                        }}
                        className="h-10 rounded-xl border border-[#f0c7c5] px-3.5 text-sm font-semibold text-[#b42318] hover:bg-[#fff5f5]"
                      >
                        Remove Field
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={saveField}
                      className="h-10 rounded-xl bg-[#1f6a58] px-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#175245]"
                    >
                      {isIndividualRegistration ? (editingField ? t("studio.saveField") : t("studio.addField")) : "Save Changes"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 rounded-2xl border border-dashed border-[#cfe0d6] bg-[#fcfefd] p-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#f1f8f4]">
                      <FieldTypeIcon fieldType="text" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#06201c]">{t("studio.selectFieldToEdit")}</p>
                      <p className="mt-1 text-xs leading-5 text-[#52736a]">{t("studio.fieldEditorHelp")}</p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-sm text-[#52736a]">
                    {[
                      t("studio.fieldEditorTipSelect"),
                      t("studio.fieldEditorTipScope"),
                      t("studio.fieldEditorTipScroll"),
                    ].map((item) => (
                      <div key={item} className="flex items-start gap-2">
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#e8f6ee] text-[10px] font-bold text-[#1f6a58]">
                          ✓
                        </span>
                        <p>{item}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </aside>

        <div className={`space-y-5 ${
          isIndividualRegistration
            ? "xl:col-start-1 xl:row-start-1"
            : ""
        }`}>
          {(!isIndividualRegistration || studioMode !== "preview") ? (
          <>
          {!isIndividualRegistration ? <section className="rounded-[28px] border border-[#bfd6ff] bg-[#f3f7ff] px-5 py-4 shadow-sm">
            <p className="text-base font-bold text-[#1c4ed8]">Drag sections to reorder</p>
            <p className="mt-1 text-sm text-[#5670a6]">
              {isIndividualRegistration
                ? t("builder.individualSectionOrder")
                : "Use the existing rearrange controls to change the onboarding wizard flow. Enterprise owners will see sections in this exact order."}
            </p>
          </section> : null}

          {!isIndividualRegistration ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={addSection}
              className="h-11 rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#175245]"
            >
              + Add Section
            </button>
          </div>
          ) : null}

          {form.sections.length === 0 ? (
            <section className="rounded-[24px] border border-dashed border-[#cfe0d6] bg-[#fcfefd] p-8 text-center shadow-sm">
              <p className="text-lg font-bold text-[#06201c]">No sections yet</p>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#52736a]">
                Start by adding a section, then add fields to build this onboarding form.
              </p>
              <button
                type="button"
                onClick={addSection}
                className="mt-5 h-11 rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white shadow-sm"
              >
                + Add Section
              </button>
            </section>
          ) : (
            <DndContext collisionDetection={closestCenter} onDragEnd={handleSectionDragEnd}>
              <SortableContext
                items={form.sections.map((section) => section.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-4">
                  {form.sections.map((section, sectionIndex) => {
                    const isSelected = section.id === activeSectionId;

                    return (
                      <SortableSectionCard
                        key={section.id}
                        section={section}
                        isActive={isSelected}
                        sectionNumber={isIndividualRegistration ? sectionIndex + 1 : undefined}
                        showStudioDetails={isIndividualRegistration}
                        onDuplicate={isIndividualRegistration ? () => duplicateSection(section.id) : undefined}
                        onSelect={() => selectSection(section.id)}
                        onDelete={() => deleteSection(section.id)}
                      >
                        <div className="space-y-3">
                          {isSelected && !isIndividualRegistration ? (
                            <label className="block">
                              <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">
                                Section Title
                              </span>
                              <input
                                type="text"
                                value={activeSection?.title ?? ""}
                                onChange={(event) => updateSelectedSectionTitle(event.target.value)}
                                className="mt-1.5 h-10 w-full rounded-2xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                              />
                            </label>
                          ) : null}

                          <DndContext
                            collisionDetection={closestCenter}
                            onDragEnd={(event) => handleFieldDragEnd(section.id, event)}
                          >
                            <SortableContext
                              items={section.fields.map((field) => field.id)}
                              strategy={verticalListSortingStrategy}
                            >
                              <div className="space-y-2.5">
                                {section.fields.map((field) => (
                                  <SortableFieldCard
                                    key={field.id}
                                    field={field}
                                    isSelected={editingFieldId === field.id}
                                    showStudioDetails={isIndividualRegistration}
                                    onEdit={() => openEditFieldPanel(section.id, field)}
                                    onDelete={() => deleteField(field.id)}
                                    onToggleRequired={() => toggleFieldRequired(section.id, field.id)}
                                  />
                                ))}
                              </div>
                            </SortableContext>
                          </DndContext>

                          {isSelected && isFieldEditorOpen && !editingFieldId && !isIndividualRegistration ? (
                            <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-[#b7d1c5] bg-[#fcfefd] px-4 py-3 sm:flex-row sm:items-center">
                              <div className="flex-1 space-y-2">
                                <input
                                  type="text"
                                  value={fieldDraft.label}
                                  onChange={(event) =>
                                    setFieldDraft((current) => ({
                                      ...current,
                                      label: event.target.value,
                                      field_key:
                                        current.field_key.trim().length > 0 &&
                                        current.field_key !== slugifyFieldKey(current.label)
                                          ? current.field_key
                                          : createUniqueFieldKey(event.target.value, form.sections),
                                    }))
                                  }
                                  placeholder="Enter field label..."
                                  className="h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                                />
                                {supportsOptions(fieldDraft.field_type) && !isIndividualRegistration ? (
                                  <label className="block">
                                    <span className="mb-1 inline-block text-xs font-semibold text-[#52736a]">
                                      Choices
                                    </span>
                                    <input
                                      type="text"
                                      value={fieldDraft.optionsText}
                                      onChange={(event) => {
                                        setFieldDraft((current) => ({
                                          ...current,
                                          optionsText: event.target.value,
                                          optionItems: parseOptions(event.target.value),
                                        }));
                                        setQuickAddOptionsError(null);
                                      }}
                                      placeholder={t("fields.optionsPlaceholder")}
                                      className="min-h-20 w-full rounded-xl border border-[#d7e5df] bg-white px-3 py-2 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
                                    />
                                    {quickAddOptionsError ? (
                                      <p className="mt-1 text-xs font-medium text-[#b42318]">
                                        {quickAddOptionsError}
                                      </p>
                                    ) : (
                                      <p className="mt-1 text-xs text-[#7f9d94]">
                                        {t("fields.optionsHint")}
                                      </p>
                                    )}
                                  </label>
                                ) : null}
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    saveField();
                                  }}
                                  className="rounded-full bg-[#1f6a58] px-4 py-2 text-xs font-bold text-white"
                                >
                                  Add
                                </button>
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setIsFieldEditorOpen(false);
                                    setEditingFieldId(null);
                                    setFieldDraft(createFieldDraft());
                                    setQuickAddOptionsError(null);
                                  }}
                                  className="rounded-full px-3 py-2 text-xs font-semibold text-[#52736a]"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : !isIndividualRegistration || !isFieldEditorOpen ? (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openAddFieldPanelForSection(section.id);
                                }}
                                className="flex w-full items-center justify-start rounded-2xl border border-dashed border-[#cfe0d6] bg-[#fcfefd] px-4 py-3 text-left text-sm font-semibold text-[#52736a] hover:bg-[#f4faf7]"
                              >
                                {isIndividualRegistration ? `+ ${t("studio.addField")}` : `+ Add ${fieldTypeLabel(fieldDraft.field_type)} field`}
                              </button>
                              {isIndividualRegistration ? (
                                <p className="text-xs text-[#7f9d94]">{t("studio.addFieldHelp")}</p>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </SortableSectionCard>
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          )}
          {isIndividualRegistration ? (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <button
                  type="button"
                  onClick={addSection}
                  className="rounded-full border border-[#cfe0d8] bg-white px-4 py-2 text-sm font-bold text-[#1f6a58] transition hover:bg-[#f4faf7]"
                >
                  + Add Section
                </button>
                <p className="text-xs text-[#7f9d94]">{t("studio.addSectionHelp")}</p>
              </div>
              <article className="rounded-xl border border-dashed border-[#cfe0d8] bg-white p-4">
                <p className="font-semibold text-[#06201c]">
                  {t("studio.sectionNumber", { number: form.sections.length + 1 })} {t("studio.reviewSubmit")}
                </p>
                <p className="mt-1 text-sm text-[#52736a]">{t("studio.reviewSubmitHelp")}</p>
              </article>
            </>
          ) : null}
          </>
          ) : null}

          {isIndividualRegistration && studioMode === "preview" ? (
            <IndividualFormPreview
              sectionRef={previewRef}
              formName={form.name}
              formDescription={form.description}
              sections={form.sections}
              activeSectionId={activeSectionId}
              previewScope={previewScope}
              onPreviewScopeChange={setPreviewScope}
              perspective={previewPerspective}
              onPerspectiveChange={setPreviewPerspective}
              viewport={previewViewport}
              onViewportChange={setPreviewViewport}
            />
          ) : !isIndividualRegistration ? (
          <section ref={previewRef} className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">Preview</p>
                <h3 className="mt-1 text-base font-bold text-[#06201c]">
                  {previewScope === "full" ? "Full Form Preview" : "Selected Section Preview"}
                </h3>
              </div>
              <div className="inline-flex rounded-full border border-[#d7e5df] bg-[#f9fcfa] p-1">
                <button
                  type="button"
                  onClick={() => setPreviewScope("section")}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${
                    previewScope === "section" ? "bg-[#e8f6ee] text-[#1f6a58]" : "text-[#52736a]"
                  }`}
                >
                  Section
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewScope("full")}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${
                    previewScope === "full" ? "bg-[#e8f6ee] text-[#1f6a58]" : "text-[#52736a]"
                  }`}
                >
                  Full Form
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
                <p className="text-sm font-bold text-[#06201c]">{form.name}</p>
                <p className="mt-1 text-sm text-[#52736a]">{form.description}</p>
              </div>

              <div className="space-y-5">
                {previewSections.map((section) => (
                  <div key={section.id} className="rounded-2xl border border-[#edf3f0] bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-[#06201c]">{section.title}</h4>
                        <p className="mt-1 text-xs text-[#7f9d94]">{section.fields.length} field(s)</p>
                      </div>
                      <span className="rounded-full bg-[#e8f6ee] px-2.5 py-1 text-[11px] font-bold text-[#16825b]">
                        {section.id === activeSectionId && previewScope === "section" ? "Active" : "Preview"}
                      </span>
                    </div>

                    <div className="mt-4 space-y-3">
                      {section.fields.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[#d7e5df] bg-[#f9fcfa] px-4 py-10 text-center">
                          <p className="text-sm font-semibold text-[#06201c]">No fields to preview yet.</p>
                        </div>
                      ) : (
                        section.fields.map((field) => <FieldControlPreview key={field.id} field={field} />)
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
          ) : null}

        </div>
      </div>
      {isIndividualRegistration ? (
        <IndividualInspectorDrawer
          open={studioMode !== "preview" && inspectorMode !== "none"}
          mode={inspectorMode}
          onClose={closeIndividualInspector}
          sectionName={activeSection?.title ?? ""}
          coreFields={coreFields}
          existingFieldLocations={new Map(
            form.sections.flatMap((s) =>
              s.fields.map((f) => [f.core_key ?? f.field_key, { sectionId: s.id, sectionTitle: s.title }] as const),
            ),
          )}
          availableFieldTypes={availableFieldTypes}
          sectionDraft={inspectorSectionDraft}
          onSectionDraftChange={(patch) =>
            setInspectorSectionDraft((prev) => (prev ? { ...prev, ...patch } : prev))
          }
          onSaveSection={handleSaveInspectorSection}
          fieldDraft={inspectorFieldDraft}
          onFieldDraftChange={(patch) =>
            setInspectorFieldDraft((prev) => (prev ? { ...prev, ...patch } : prev))
          }
          onSaveField={handleSaveInspectorField}
          onRemoveField={handleRemoveInspectorField}
          onAddCoreField={handleAddCoreField}
          onAddCustomField={handleAddCustomField}
        />
      ) : null}
      {isIndividualRegistration ? (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={saveDraft}
            disabled={isSaving || isPublishing}
            className="rounded-full border border-[#cfe0d8] bg-white px-5 py-2.5 text-sm font-bold text-[#1f6a58] transition hover:border-[#1f6a58] hover:bg-[#eef6f2] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? t("builder.saving") : t("builder.saveDraft")}
          </button>
          <button
            type="button"
            onClick={publishForm}
            disabled={isSaving || isPublishing}
            className="rounded-full bg-[#1f6a58] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#195646] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPublishing ? t("builder.publishing") : t("builder.saveAndPublish")}
          </button>
        </div>
      ) : null}
      </>
      ) : null}
    </>
  );
}
