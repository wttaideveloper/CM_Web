import type {
  CountryIdTypesResponse,
  CountryRule,
  PhysicianApplication,
  PhysicianApplicationDraftInput,
  ProfessionConfig,
  CustomValue,
  FormConfigurationField,
  FormConfigurationSection,
  FormConfigurationVersion,
  FormFieldRenderer,
} from "./types";
import { isPortablePersonalIdPattern } from "./id-pattern";

export type ProviderApplicationIssueReason =
  | "required"
  | "invalid"
  | "expired"
  | "dateOrder"
  | "tagMinLength"
  | "tagMaxLength";

export interface ProviderApplicationIssue {
  field: string;
  reason: ProviderApplicationIssueReason;
}

export interface ProviderApplicationValidationContext {
  profession?: ProfessionConfig;
  country?: CountryRule;
  idTypes?: CountryIdTypesResponse;
  savedPersonalId?: {
    maskedNumber?: string | null;
    type?: string | null;
    country?: string | null;
  };
}

function isBlank(value: string | number | null | undefined) {
  return value === undefined || (typeof value === "string" && !value.trim());
}

function isValidDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export const MAX_PROVIDER_BIO_LENGTH = 4000;
export const MAX_PROVIDER_YEARS_EXPERIENCE = 80;
export const MAX_PROVIDER_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

export type ProviderDocumentPreflightError = "type" | "size";

/** Performs applicant-facing document checks before the server upload. */
export function validateProviderDocumentFile(file: Pick<File, "name" | "type" | "size">): ProviderDocumentPreflightError | null {
  if (file.size > MAX_PROVIDER_DOCUMENT_SIZE_BYTES) {
    return "size";
  }

  const normalizedType = file.type.toLowerCase();
  const normalizedName = file.name.toLowerCase();
  const allowedType =
    normalizedType === "application/pdf" ||
    normalizedType === "image/jpeg" ||
    normalizedType === "image/png";
  const allowedExtension =
    normalizedName.endsWith(".pdf") ||
    normalizedName.endsWith(".jpg") ||
    normalizedName.endsWith(".jpeg") ||
    normalizedName.endsWith(".png");

  if (!allowedType && normalizedType !== "" && normalizedType !== "application/octet-stream") {
    return "type";
  }

  return allowedType || allowedExtension ? null : "type";
}

export function isValidEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function isValidLinkedInProfileUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname === "linkedin.com" || url.hostname === "www.linkedin.com") &&
      !url.username &&
      !url.password &&
      !url.port &&
      /^\/in\/[A-Za-z0-9._%~-]+\/?$/.test(url.pathname) &&
      !url.hash
    );
  } catch {
    return false;
  }
}

export function getSafeLinkedInProfileUrl(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed && isValidLinkedInProfileUrl(trimmed) ? trimmed : null;
}

/** Validates configured ID formats without depending on browser pattern handling. */
export function isValidPersonalIdNumber(
  value: string | null | undefined,
  pattern: string | null | undefined,
) {
  if (!value?.trim()) return true;
  const normalized = normalizePersonalIdNumberInput(value);
  if (!normalized || normalized.length > 40) return false;
  if (!pattern) return true;
  if (!isPortablePersonalIdPattern(pattern)) return true;
  try {
    return new RegExp(`^(?:${pattern})$`).test(normalized);
  } catch {
    return false;
  }
}

/** Removes country-specific extra values only when matching country metadata is available. */
export function pruneDraftExtraFieldsForCountry(
  draft: PhysicianApplicationDraftInput,
  selectedCountry?: CountryRule,
): PhysicianApplicationDraftInput {
  if (
    !selectedCountry ||
    !draft.country ||
    selectedCountry.country.toUpperCase() !== draft.country.toUpperCase() ||
    !draft.extra
  ) {
    return draft;
  }

  const allowedFields = new Set(
    selectedCountry.extra_fields.map((field) => field.key),
  );
  const extra = Object.fromEntries(
    Object.entries(draft.extra).filter(([key]) => allowedFields.has(key)),
  );
  if (Object.keys(extra).length === Object.keys(draft.extra).length) {
    return draft;
  }
  return { ...draft, extra };
}

/** Mirrors backend ID normalization by removing separators and uppercasing. */
export function normalizePersonalIdNumberInput(value: string) {
  return value.replace(/[\s.-]/g, "").toUpperCase();
}

/**
 * Returns whether the applicant still needs a generic identity document upload
 * when country-specific personal ID rules do not already collect one.
 * Track B (non-licensed) applications always require either a personal ID
 * document or a generic identity document on the backend.
 */
export function needsGenericIdentityDocument(
  country: CountryRule | undefined,
  idTypes: CountryIdTypesResponse | undefined,
  draft: Pick<
    PhysicianApplicationDraftInput,
    "personal_id_type" | "personal_id_document_id"
  >,
  profession?: ProfessionConfig,
): boolean {
  if (!country) return false;
  const identityRequired = Boolean(
    country.requires_identity_document ||
      (profession && !profession.requires_credentials),
  );
  if (!identityRequired) return false;
  if (draft.personal_id_document_id?.trim()) return false;

  const personalIdActive = Boolean(
    country.requires_personal_id || idTypes?.required || draft.personal_id_type,
  );
  if (!personalIdActive) return true;

  const availableIdTypes = idTypes?.id_types ?? country.id_types ?? [];
  const selectedIdType = availableIdTypes.find(
    (item) => item.code === draft.personal_id_type,
  );
  if (selectedIdType) {
    return !selectedIdType.document_required;
  }

  if (availableIdTypes.length === 0) {
    return false;
  }
  return !availableIdTypes.some((item) => item.document_required);
}

/** Clears country-bound credentials and write-only identity input after a country switch. */
export function createDraftCountryChangePatch(
  country: string,
): Partial<PhysicianApplicationDraftInput> {
  return {
    country,
    registration_authority: null,
    registration_number: null,
    registration_issued_on: null,
    registration_expires_on: null,
    extra: {},
    license_document_id: null,
    identity_document_id: null,
    personal_id_type: null,
    personal_id_number: undefined,
    personal_id_expires_on: null,
    personal_id_document_id: null,
    certification_name: null,
    issuing_organization: null,
    certification_issued_on: null,
    certification_expires_on: null,
    certificate_document_id: null,
  };
}

/** Clears profession-specific credential fields while preserving identity evidence. */
export function createDraftProfessionChangePatch(
  profession: string,
): Partial<PhysicianApplicationDraftInput> {
  return {
    profession,
    registration_authority: null,
    registration_number: null,
    registration_issued_on: null,
    registration_expires_on: null,
    extra: {},
    license_document_id: null,
    certification_name: null,
    issuing_organization: null,
    certification_issued_on: null,
    certification_expires_on: null,
    certificate_document_id: null,
  };
}

/** Returns live client-side issues; the API remains authoritative on submission. */
export function getProviderApplicationIssues(
  draft: PhysicianApplicationDraftInput,
  context: ProviderApplicationValidationContext,
  now = new Date(),
): ProviderApplicationIssue[] {
  const issues: ProviderApplicationIssue[] = [];
  const add = (field: string, reason: ProviderApplicationIssueReason) => {
    if (!issues.some((issue) => issue.field === field && issue.reason === reason)) {
      issues.push({ field, reason });
    }
  };
  const requireValue = (
    field: string,
    value: string | number | null | undefined,
  ) => {
    if (isBlank(value)) add(field, "required");
  };
  const checkDate = (field: string, value: string | null | undefined) => {
    if (value && !isValidDateOnly(value)) add(field, "invalid");
  };
  const checkExpiry = (
    field: string,
    issuedValue: string | null | undefined,
    expiresValue: string | null | undefined,
  ) => {
    if (!expiresValue || !isValidDateOnly(expiresValue)) return;
    if (issuedValue && isValidDateOnly(issuedValue) && expiresValue < issuedValue) {
      add(field, "dateOrder");
    }
    if (expiresValue <= now.toISOString().slice(0, 10)) add(field, "expired");
  };
  const checkFutureIssueDate = (
    field: string,
    value: string | null | undefined,
  ) => {
    if (value && isValidDateOnly(value) && value > now.toISOString().slice(0, 10)) {
      add(field, "invalid");
    }
  };

  requireValue("profession", draft.profession);
  requireValue("country", draft.country);
  if (draft.profession && !context.profession) add("profession", "invalid");
  if (draft.country && !context.country) add("country", "invalid");
  requireValue("full_name", draft.full_name);
  requireValue("email", draft.email);
  requireValue("phone", draft.phone);
  requireValue("specialty", draft.specialty);
  requireValue("qualification", draft.qualification);
  if (draft.years_experience === undefined) {
    add("years_experience", "required");
  } else if (
    !Number.isFinite(draft.years_experience) ||
    !Number.isInteger(draft.years_experience) ||
    draft.years_experience < 0 ||
    draft.years_experience > MAX_PROVIDER_YEARS_EXPERIENCE
  ) {
    add("years_experience", "invalid");
  }
  requireValue("bio", draft.bio);
  if ((draft.bio?.length ?? 0) > MAX_PROVIDER_BIO_LENGTH) {
    add("bio", "invalid");
  }

  if (draft.email?.trim() && !isValidEmailAddress(draft.email)) {
    add("email", "invalid");
  }
  if (draft.linkedin_url?.trim() && !isValidLinkedInProfileUrl(draft.linkedin_url.trim())) {
    add("linkedin_url", "invalid");
  }

  const { profession, country, idTypes, savedPersonalId } = context;
  if (profession?.requires_credentials) {
    requireValue("registration_authority", draft.registration_authority);
    requireValue("registration_number", draft.registration_number);
    checkDate("registration_issued_on", draft.registration_issued_on);
    checkFutureIssueDate("registration_issued_on", draft.registration_issued_on);
    if (country?.requires_expiry) {
      requireValue("registration_expires_on", draft.registration_expires_on);
    }
    checkDate("registration_expires_on", draft.registration_expires_on);
    checkExpiry(
      "registration_expires_on",
      draft.registration_issued_on,
      draft.registration_expires_on,
    );
    if (country?.requires_license_document) {
      requireValue("license_document_id", draft.license_document_id);
    }
    country?.extra_fields.forEach((field) => {
      if (field.required) {
        requireValue(`extra.${field.key}`, String(draft.extra?.[field.key] ?? ""));
      }
    });
  } else if (profession) {
    requireValue("certification_name", draft.certification_name);
    requireValue("issuing_organization", draft.issuing_organization);
    requireValue("certification_issued_on", draft.certification_issued_on);
    requireValue("certificate_document_id", draft.certificate_document_id);
    checkDate("certification_issued_on", draft.certification_issued_on);
    checkFutureIssueDate("certification_issued_on", draft.certification_issued_on);
    checkDate("certification_expires_on", draft.certification_expires_on);
    checkExpiry(
      "certification_expires_on",
      undefined,
      draft.certification_expires_on,
    );
  }

  if (needsGenericIdentityDocument(country, idTypes, draft, profession)) {
    requireValue("identity_document_id", draft.identity_document_id);
  }

  const personalIdRequired = Boolean(country?.requires_personal_id || idTypes?.required);
  const selectedIdType = idTypes?.id_types.find(
    (idType) => idType.code === draft.personal_id_type,
  );
  const savedIdMatchesSelection = Boolean(
    savedPersonalId?.maskedNumber &&
      draft.personal_id_type === savedPersonalId.type &&
      draft.country === savedPersonalId.country,
  );
  const personalIdSelected = Boolean(draft.personal_id_type);
  if (personalIdRequired || personalIdSelected) {
    requireValue("personal_id_type", draft.personal_id_type);
    if (!savedIdMatchesSelection) {
      requireValue("personal_id_number", draft.personal_id_number);
      if (
        !isValidPersonalIdNumber(
          draft.personal_id_number,
          selectedIdType?.pattern,
        )
      ) {
        add("personal_id_number", "invalid");
      }
    }
    if (selectedIdType?.requires_expiry) {
      requireValue("personal_id_expires_on", draft.personal_id_expires_on);
    }
    checkDate("personal_id_expires_on", draft.personal_id_expires_on);
    checkExpiry(
      "personal_id_expires_on",
      undefined,
      draft.personal_id_expires_on,
    );
    if (selectedIdType?.document_required && !savedIdMatchesSelection) {
      requireValue("personal_id_document_id", draft.personal_id_document_id);
    }
  }

  return issues;
}

/** Hydrates editable fields without copying a masked, write-only ID into the form. */
export function createDraftInputFromApplication(
  application: PhysicianApplication,
): PhysicianApplicationDraftInput {
  return {
    profession: application.profession ?? undefined,
    country: application.country ?? undefined,
    full_name: application.full_name ?? "",
    email: application.email ?? "",
    phone: application.phone ?? "",
    specialty: application.specialty ?? "",
    domain: application.domain ?? "",
    pillar: application.pillar ?? "",
    qualification: application.qualification ?? "",
    years_experience: application.years_experience ?? undefined,
    bio: application.bio ?? "",
    linkedin_url: application.linkedin_url ?? "",
    registration_authority: application.registration_authority ?? "",
    registration_number: application.registration_number ?? "",
    registration_issued_on: application.registration_issued_on ?? "",
    registration_expires_on: application.registration_expires_on ?? "",
    extra: application.extra ?? {},
    certification_name: application.certification_name ?? "",
    issuing_organization: application.issuing_organization ?? "",
    certification_issued_on: application.certification_issued_on ?? "",
    certification_expires_on: application.certification_expires_on ?? "",
    personal_id_type: application.personal_id_type ?? "",
    personal_id_expires_on: application.personal_id_expires_on ?? "",
    license_document_id: application.license_document_id ?? undefined,
    identity_document_id: application.identity_document_id ?? undefined,
    personal_id_document_id:
      application.personal_id_document_id ?? undefined,
    certificate_document_id: application.certificate_document_id ?? undefined,
    form_configuration_version_id:
      application.form_configuration_version_id ?? undefined,
    custom_values: Array.isArray(application.custom_values)
      ? application.custom_values
      : [],
  };
}

export function getCustomValueMap(
  values: CustomValue[] | null | undefined,
): Record<string, CustomValue["value"]> {
  if (!Array.isArray(values)) return {};
  return Object.fromEntries(
    values
      .filter((item) => typeof item?.stable_key === "string")
      .map((item) => [item.stable_key, item.value]),
  );
}

export function serializeCustomValues(
  values: Record<string, CustomValue["value"]>,
): CustomValue[] {
  return Object.entries(values)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([stableKey, value]) => ({
      stable_key: stableKey,
      value,
    }));
}

export function hydrateCustomValues(
  values: CustomValue[] | null | undefined,
): Record<string, CustomValue["value"]> {
  return getCustomValueMap(values);
}

export function isCustomValueCompatibleWithField(
  value: CustomValue["value"] | undefined,
  previousRenderer: FormConfigurationField["renderer"],
  nextRenderer: FormConfigurationField["renderer"],
): boolean {
  if (value === undefined || value === null) return false;
  const rendererCategory = (
    renderer: FormFieldRenderer,
    currentValue: CustomValue["value"],
  ): string | null => {
    if (renderer === "image" || renderer === "media_upload") return "image";
    if (renderer === "file" || renderer === "file_upload") return "file";
    if (renderer === "video") return "video";
    if (renderer === "tags") return "tags";
    if (renderer === "multiselect" || renderer === "checkbox") {
      return Array.isArray(currentValue)
        ? "string-array"
        : renderer === "checkbox" && typeof currentValue === "boolean"
          ? "boolean"
          : null;
    }
    if (renderer === "number") return "number";
    if (renderer === "date") return "date";
    if (renderer === "time") return "time";
    if (renderer === "url") return "url";
    if (
      renderer === "text" ||
      renderer === "rich_text" ||
      renderer === "textarea" ||
      renderer === "dropdown" ||
      renderer === "select" ||
      renderer === "radio"
    ) {
      return "text";
    }
    return null;
  };
  const previousCategory = rendererCategory(previousRenderer, value);
  if (
    previousCategory === null ||
    previousCategory !== rendererCategory(nextRenderer, value)
  ) {
    return false;
  }
  if (previousCategory === "number") return typeof value === "number";
  if (previousCategory === "boolean") return typeof value === "boolean";
  if (
    previousCategory === "string-array" ||
    previousCategory === "tags" ||
    previousCategory === "image" ||
    previousCategory === "file" ||
    previousCategory === "video"
  ) {
    return Array.isArray(value) && value.every((item) => typeof item === "string");
  }
  return typeof value === "string";
}

export function preserveCompatibleCustomValues(
  values: CustomValue[] | null | undefined,
  previousFields: FormConfigurationField[],
  nextFields: FormConfigurationField[],
): CustomValue[] {
  if (!Array.isArray(values)) return [];
  const previousFieldByKey = new Map(
    previousFields
      .filter((field) => field.source === "custom")
      .map((field) => [field.stable_key, field]),
  );
  const nextFieldByKey = new Map(
    nextFields
      .filter((field) => field.source === "custom")
      .map((field) => [field.stable_key, field]),
  );
  return values.flatMap((item) => {
    if (!item || typeof item.stable_key !== "string") return [];
    const previousField = previousFieldByKey.get(item.stable_key);
    const nextField = nextFieldByKey.get(item.stable_key);
    if (
      !previousField ||
      !nextField ||
      !isCustomValueCompatibleWithField(
        item.value,
        previousField.renderer,
        nextField.renderer,
      )
    ) {
      return [];
    }
    return [
      {
        ...(nextField.id ? { field_id: nextField.id } : {}),
        stable_key: nextField.stable_key,
        value: item.value,
      },
    ];
  });
}

export function evaluateFormFieldVisibility(
  field: FormConfigurationField,
  values: Record<string, CustomValue["value"]>,
): boolean {
  const settings = field.composite_config?.frontend_settings;
  if (field.admin_only || field.disabled) return false;
  if (!settings?.visibility) return true;
  const rule = settings.visibility;
  const actual = values[rule.field_key];
  switch (rule.operator) {
    case "not_equals":
      return actual !== rule.value;
    case "in":
      return Array.isArray(rule.value) && rule.value.includes(String(actual));
    case "not_in":
      return Array.isArray(rule.value) && !rule.value.includes(String(actual));
    case "equals":
    default:
      return Array.isArray(rule.value)
        ? rule.value.includes(String(actual))
        : actual === rule.value ||
          (typeof actual === "string" && actual === String(rule.value));
  }
}

export interface DynamicCustomFieldIssue {
  field: string;
  stableKey: string;
  fieldId: string;
  reason:
    | "required"
    | "invalid"
    | "tagMinLength"
    | "tagMaxLength";
  message: string;
}

function isCustomValueBlank(value: CustomValue["value"] | undefined): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function validateDynamicCustomFields(
  configuration: FormConfigurationVersion | null,
  values: Record<string, CustomValue["value"]>,
): DynamicCustomFieldIssue[] {
  if (!configuration) return [];
  const issues: DynamicCustomFieldIssue[] = [];
  const fields = (configuration.sections ?? []).flatMap((section: FormConfigurationSection) =>
    (section.fields ?? []).filter((field) => field.source === "custom"),
  );
  for (const field of fields) {
    if (!evaluateFormFieldVisibility(field, values)) continue;
    const value = values[field.stable_key];
    const validation = field.validation ?? {};
    const required = Boolean(field.required || validation.required);
    if (required && isCustomValueBlank(value)) {
      issues.push({
        field: `custom.${field.stable_key}`,
        stableKey: field.stable_key,
        fieldId: field.id,
        reason: "required",
        message: "This field is required.",
      });
      continue;
    }
    if (isCustomValueBlank(value)) continue;

    if (typeof value === "string") {
      if (
        validation.min_length != null &&
        value.length < validation.min_length
      ) {
        issues.push({
          field: `custom.${field.stable_key}`,
          stableKey: field.stable_key,
          fieldId: field.id,
          reason: "invalid",
          message: `Minimum length is ${validation.min_length}.`,
        });
      }
      if (
        validation.max_length != null &&
        value.length > validation.max_length
      ) {
        issues.push({
          field: `custom.${field.stable_key}`,
          stableKey: field.stable_key,
          fieldId: field.id,
          reason: "invalid",
          message: `Maximum length is ${validation.max_length}.`,
        });
      }
      if (validation.pattern) {
        try {
          if (!new RegExp(validation.pattern).test(value)) {
            issues.push({
              field: `custom.${field.stable_key}`,
              stableKey: field.stable_key,
              fieldId: field.id,
              reason: "invalid",
              message: "The value does not match the required format.",
            });
          }
        } catch {
          // Ignore an invalid backend regular expression; the backend remains authoritative.
        }
      }
      if (
        field.renderer === "url" &&
        (() => {
          try {
            return new URL(value).protocol !== "https:" &&
              new URL(value).protocol !== "http:";
          } catch {
            return true;
          }
        })()
      ) {
        issues.push({
          field: `custom.${field.stable_key}`,
          stableKey: field.stable_key,
          fieldId: field.id,
          reason: "invalid",
          message: "Enter a valid URL.",
        });
      }
    }

    if (typeof value === "number") {
      if (validation.min != null && value < validation.min) {
        issues.push({
          field: `custom.${field.stable_key}`,
          stableKey: field.stable_key,
          fieldId: field.id,
          reason: "invalid",
          message: `Minimum value is ${validation.min}.`,
        });
      }
      if (validation.max != null && value > validation.max) {
        issues.push({
          field: `custom.${field.stable_key}`,
          stableKey: field.stable_key,
          fieldId: field.id,
          reason: "invalid",
          message: `Maximum value is ${validation.max}.`,
        });
      }
    }

    if (
      Array.isArray(value) &&
      ["checkbox", "multiselect", "tags", "image", "media_upload", "file", "file_upload", "video"].includes(field.renderer)
    ) {
      if (validation.min != null && value.length < validation.min) {
        issues.push({
          field: `custom.${field.stable_key}`,
          stableKey: field.stable_key,
          fieldId: field.id,
          reason: "invalid",
          message: `Select at least ${validation.min} item(s).`,
        });
      }
      if (validation.max != null && value.length > validation.max) {
        issues.push({
          field: `custom.${field.stable_key}`,
          stableKey: field.stable_key,
          fieldId: field.id,
          reason: "invalid",
          message: `Select no more than ${validation.max} item(s).`,
        });
      }
      if (field.renderer === "tags") {
        for (const tag of value) {
          if (typeof tag !== "string") continue;
          if (validation.min_length != null && tag.length < validation.min_length) {
            issues.push({
              field: `custom.${field.stable_key}`,
              stableKey: field.stable_key,
              fieldId: field.id,
              reason: "tagMinLength",
              message: `Each tag must contain at least ${validation.min_length} characters.`,
            });
          }
          if (validation.max_length != null && tag.length > validation.max_length) {
            issues.push({
              field: `custom.${field.stable_key}`,
              stableKey: field.stable_key,
              fieldId: field.id,
              reason: "tagMaxLength",
              message: `Each tag must contain no more than ${validation.max_length} characters.`,
            });
          }
        }
      }
    }
  }
  return issues;
}
