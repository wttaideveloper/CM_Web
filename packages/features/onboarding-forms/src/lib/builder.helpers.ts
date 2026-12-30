import type {
  CreateOnboardingFormPayload,
  FormStatus,
  OnboardingFormDto,
  OnboardingFormField,
  OnboardingFormOption,
  OnboardingFormSection,
  RegistrationType,
} from "../types/onboarding-form.types";
import type { BuilderField, BuilderFieldType, BuilderForm, BuilderOption, BuilderSection, FieldDraft } from "../types/builder.types";
import { backendFieldTypes, enterpriseTypeOptions, registrationTypeOptions } from "./builder.constants";

export function createBuilderId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function slugifyFieldKey(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function getAllFieldKeys(sections: BuilderSection[]) {
  return new Set(
    sections.flatMap((section) => section.fields.map((field) => field.field_key).filter(Boolean)),
  );
}

export function createUniqueFieldKey(baseValue: string, sections: BuilderSection[]) {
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

export function supportsOptions(fieldType: BuilderFieldType) {
  return ["dropdown", "select", "checkbox", "radio", "multiselect"].includes(fieldType);
}

export function parseOptions(value: string): BuilderOption[] {
  return value.split(/\r?\n/).flatMap((line) => {
    const trimmed = line.trim();
    if (!trimmed) return [];
    const separator = trimmed.indexOf("|");
    if (separator >= 0) {
      const optionValue = trimmed.slice(0, separator).trim();
      const label = trimmed.slice(separator + 1).trim();
      return optionValue ? [{ value: optionValue, label: label || optionValue }] : [];
    }
    return trimmed.split(",").map((item) => item.trim()).filter(Boolean)
      .map((item) => ({ value: item, label: item }));
  });
}

export function joinOptions(options: BuilderOption[]) {
  return options.map(({ value, label }) => value === label ? value : `${value}|${label}`).join("\n");
}

export function updateOptionLabel(
  options: BuilderOption[],
  index: number,
  label: string,
): BuilderOption[] {
  return options.map((option, optionIndex) => {
    if (optionIndex !== index) return option;
    const slug = label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const nextValue = option.value === option.label ? (slug || option.value) : option.value;
    return { value: nextValue, label };
  });
}

export function normalizeOptionItems(options: OnboardingFormField["options"] | undefined): BuilderOption[] {
  return (options ?? [])
    .map((option, index) => ({
      option,
      index,
      position: typeof option === "string" ? index + 1 : option.position ?? index + 1,
    }))
    .sort((left, right) => left.position - right.position)
    .map(({ option }) => typeof option === "string"
      ? { value: option, label: option }
      : { value: option.value, label: option.label ?? option.value });
}

export function moveItem<T>(items: T[], fromIndex: number, toIndex: number) {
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

export function createFieldDraft(field?: BuilderField): FieldDraft {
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
    core_key: field?.core_key,
    validation: field?.validation ?? {},
    visibilityFieldKey: field?.composite_config?.frontend_settings?.visibility?.field_key ?? "",
    visibilityOperator: field?.composite_config?.frontend_settings?.visibility?.operator ?? "equals",
    visibilityValue: String(field?.composite_config?.frontend_settings?.visibility?.value ?? ""),
    tooltip: field?.composite_config?.frontend_settings?.tooltip ?? "",
    step: String(field?.composite_config?.frontend_settings?.step ?? ""),
    contentVisibility: field?.composite_config?.frontend_settings?.content_visibility ?? "published",
    uploadMimeTypes: field?.composite_config?.frontend_settings?.upload?.allowed_mime_types?.join(", ") ?? "",
    uploadMaxFileSizeMb: String(field?.composite_config?.frontend_settings?.upload?.max_file_size_mb ?? ""),
  };
}

export function createField(overrides: Partial<BuilderField>): BuilderField {
  return {
    id: createBuilderId(),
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
    ...overrides,
  };
}

export function createSection(title: string, fields: BuilderField[] = []): BuilderSection {
  return {
    id: createBuilderId(),
    title,
    stable_key: `section_${createBuilderId()}`,
    order: 1,
    fields,
  };
}

export function normalizeSections(sections: BuilderSection[]) {
  return sections.map((section, index) => ({
    ...section,
    order: index + 1,
  }));
}

export function normalizeFields(fields: BuilderField[]) {
  return fields.map((field, index) => ({
    ...field,
    order: index + 1,
  }));
}

export function findDuplicateFieldKey(sections: BuilderSection[]) {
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

function toApiField(field: BuilderField, registrationType: RegistrationType) {
  if (registrationType === "individual") {
    const renderer = backendFieldTypes.find((supported) => supported === (field.renderer ?? field.field_type));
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

function toApiSection(section: BuilderSection, registrationType: RegistrationType) {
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
  fallbackFields: BuilderField[] = [],
): BuilderField[] {
  if (!fields.length) {
    return fallbackFields;
  }

  return fields.map((field, index) => {
    const optionItems = normalizeOptionItems(field.options);
    return {
    id: field.id ?? fallbackFields[index]?.id ?? createBuilderId(),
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

export function hydrateSections(
  sections: OnboardingFormDto["sections"],
  fallbackSections: BuilderSection[] = [],
): BuilderSection[] {
  if (!sections.length) {
    return fallbackSections;
  }

  return sections.map((section, index) => {
    const fallbackSection = fallbackSections[index];

    return {
      id: section.id ?? fallbackSection?.id ?? createBuilderId(),
      title: section.label ?? section.title ?? `Section ${index + 1}`,
      order: section.position ?? section.order ?? index + 1,
      stable_key: section.stable_key,
      fields: hydrateFields(section.fields, fallbackSection?.fields ?? []),
    };
  });
}

export function sortFields<T extends Pick<OnboardingFormField, "order" | "position">>(fields: T[]) {
  return [...fields].sort((left, right) => (left.position ?? left.order ?? 0) - (right.position ?? right.order ?? 0));
}

export function sortSections<T extends OnboardingFormSection>(sections: T[]) {
  return [...sections]
    .sort((left, right) => (left.position ?? left.order ?? 0) - (right.position ?? right.order ?? 0))
    .map((section) => ({
      ...section,
      fields: sortFields(section.fields),
    }));
}

export function isVisibleField(field: OnboardingFormField) {
  return field.visible !== false;
}

export function toRegistrationTypeValue(
  value: (typeof registrationTypeOptions)[number],
): Exclude<RegistrationType, null> {
  return value === "Individual (Professional)" ? "individual" : "enterprise";
}

export function toRegistrationTypeLabel(
  value: RegistrationType | undefined,
): (typeof registrationTypeOptions)[number] {
  return value === "individual" ? "Individual (Professional)" : "Enterprise (Business)";
}

export function toEnterpriseTypeOption(value: string | null | undefined) {
  return enterpriseTypeOptions.includes(value as (typeof enterpriseTypeOptions)[number])
    ? (value as (typeof enterpriseTypeOptions)[number])
    : "Healthcare";
}

export function buildFormPayload(
  form: BuilderForm,
  status: FormStatus,
  enterpriseType: string | null,
  registrationType: (typeof registrationTypeOptions)[number],
): CreateOnboardingFormPayload {
  const nextRegistrationType = toRegistrationTypeValue(registrationType);
  return {
    name: form.name,
    description: form.description,
    ...(nextRegistrationType === "enterprise" ? { entity_type: form.entity_type } : {}),
    enterprise_type: nextRegistrationType === "enterprise" ? enterpriseType : null,
    registration_type: nextRegistrationType,
    status,
    ...(nextRegistrationType === "individual" ? { scope: form.scope ?? "global" } : {}),
    ...(nextRegistrationType === "individual" && form.assignment ? { assignment: form.assignment } : {}),
    sections: form.sections.map((section) => toApiSection(section, nextRegistrationType)),
  };
}

export function createEmptyForm(): BuilderForm {
  return {
    name: "",
    description: "",
    entity_type: "enterprise",
    enterprise_type: "Healthcare",
    registration_type: "enterprise",
    status: "draft",
    sections: [],
  };
}

export function createEditPlaceholderForm(): BuilderForm {
  const sections = [
    {
      ...createSection("Business Info", [
        createField({
          label: "Enterprise Name",
          field_key: "business_legal_name",
          field_type: "text",
          placeholder: "Pinnacle Wellness Co.",
          help_text: "Legal enterprise name displayed across onboarding screens.",
          required: true,
          locked: false,
          visible: true,
        }),
        createField({
          label: "Trading / DBA Name",
          field_key: "business_short_name",
          field_type: "text",
          placeholder: "Pinnacle Wellness",
          help_text: "Short business name used in forms and summaries.",
          required: false,
          locked: false,
          visible: true,
        }),
      ]),
      order: 1,
    },
    {
      ...createSection("Contact", [
        createField({
          label: "Business Email",
          field_key: "business_email",
          field_type: "email",
          placeholder: "hello@pinnaclewellness.com",
          help_text: "Main email address for business communication.",
          required: true,
        }),
        createField({
          label: "Business Phone",
          field_key: "business_phone",
          field_type: "phone",
          placeholder: "+91 98765 43210",
          help_text: "Primary business contact number.",
          required: true,
        }),
        createField({
          label: "Primary Contact Name",
          field_key: "primary_contact_name",
          field_type: "text",
          placeholder: "Sarah Johnson",
          help_text: "Person responsible for onboarding responses.",
        }),
        createField({
          label: "Primary Contact Title",
          field_key: "primary_contact_title",
          field_type: "text",
          placeholder: "Founder & CEO",
          help_text: "Job title or role of the primary contact.",
        }),
      ]),
      order: 2,
    },
    {
      ...createSection("Address", [
        createField({
          label: "Registered Address",
          field_key: "registered_address",
          field_type: "textarea",
          placeholder: "Registered office address",
          help_text: "Legal registered address for the enterprise.",
        }),
        createField({
          label: "Business Address",
          field_key: "business_address",
          field_type: "textarea",
          placeholder: "Business address",
          help_text: "Operational or mailing address.",
        }),
        createField({
          label: "Communication Address",
          field_key: "communication_address",
          field_type: "textarea",
          placeholder: "Preferred communication address",
          help_text: "Where official communication should be sent.",
        }),
      ]),
      order: 3,
    },
    {
      ...createSection("Branding", [
        createField({
          label: "Logo",
          field_key: "logo_url",
          field_type: "image",
          placeholder: "https://example.com/logo.png",
          help_text: "Brand logo used in headers and cards.",
        }),
        createField({
          label: "Banner",
          field_key: "banner_url",
          field_type: "image",
          placeholder: "https://example.com/banner.png",
          help_text: "Large hero banner image for the enterprise.",
        }),
        createField({
          label: "Brand Color",
          field_key: "brand_color",
          field_type: "text",
          placeholder: "#1F5D4E",
          help_text: "Primary brand accent color.",
        }),
        createField({
          label: "Tagline",
          field_key: "tagline",
          field_type: "text",
          placeholder: "Wellness made simple",
          help_text: "Short brand phrase shown in profiles.",
        }),
      ]),
      order: 4,
    },
  ].map((section, index) => ({
    ...section,
    order: index + 1,
    fields: normalizeFields(section.fields),
  }));

  return {
    name: "Standard Enterprise Onboarding Form",
    description: "Default onboarding form for enterprise owners.",
    entity_type: "enterprise",
    enterprise_type: "Healthcare",
    registration_type: "enterprise",
    status: "draft",
    sections,
  };
}

export function badgeClass(status: FormStatus) {
  return status === "draft" || status === "in_review"
    ? "bg-[#f1f4f3] text-[#6b7f79]"
    : "bg-[#e8f6ee] text-[#16825b]";
}

export function fieldTypeLabel(fieldType: string) {
  if (fieldType === "textarea") return "Textarea";
  if (fieldType === "dropdown") return "Dropdown";
  if (fieldType === "checkbox") return "Checkbox";
  if (fieldType === "radio") return "Radio";
  if (fieldType === "file") return "File";
  if (fieldType === "image") return "Image";
  return fieldType.toUpperCase();
}

export function statusLabel(status: FormStatus) {
  if (status === "draft") return "Draft";
  if (status === "published") return "Published";
  return status;
}
