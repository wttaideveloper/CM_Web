import type {
  CountryIdTypesResponse,
  CountryRule,
  PhysicianApplication,
  PhysicianApplicationDraftInput,
  ProfessionConfig,
} from "./types";
import { isPortablePersonalIdPattern } from "./id-pattern";

export type ProviderApplicationIssueReason =
  | "required"
  | "invalid"
  | "expired"
  | "dateOrder";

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
  };
}
