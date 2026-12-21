import type {
  CountryIdTypesResponse,
  CountryRule,
  PhysicianApplication,
  PhysicianApplicationDraftInput,
  ProfessionConfig,
} from "./types";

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

function isBlank(value: string | number | undefined) {
  return value === undefined || (typeof value === "string" && !value.trim());
}

function isValidDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function localDate(value: Date) {
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("-");
}

function isValidLinkedInProfileUrl(value: string) {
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
  if (!value?.trim() || !pattern) return true;
  try {
    return new RegExp(`^(?:${pattern})$`).test(value.trim().toUpperCase());
  } catch {
    return false;
  }
}

/** Uppercases IDs whose configured format is explicitly uppercase-only. */
export function normalizePersonalIdNumberInput(
  value: string,
  pattern: string | null | undefined,
) {
  return pattern?.includes("[A-Z]") && !pattern.includes("[a-z]")
    ? value.toUpperCase()
    : value;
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
    registration_authority: "",
    registration_number: "",
    registration_issued_on: "",
    registration_expires_on: "",
    extra: {},
    license_document_id: undefined,
    identity_document_id: undefined,
    personal_id_type: "",
    personal_id_number: undefined,
    personal_id_expires_on: "",
    personal_id_document_id: undefined,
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
  const requireValue = (field: string, value: string | number | undefined) => {
    if (isBlank(value)) add(field, "required");
  };
  const checkDate = (field: string, value: string | undefined) => {
    if (value && !isValidDateOnly(value)) add(field, "invalid");
  };
  const checkExpiry = (
    field: string,
    issuedValue: string | undefined,
    expiresValue: string | undefined,
  ) => {
    if (!expiresValue || !isValidDateOnly(expiresValue)) return;
    if (issuedValue && isValidDateOnly(issuedValue) && issuedValue >= expiresValue) {
      add(field, "dateOrder");
    }
    if (expiresValue < localDate(now)) add(field, "expired");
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
  if (
    draft.years_experience === undefined ||
    !Number.isFinite(draft.years_experience) ||
    draft.years_experience < 0
  ) {
    add("years_experience", "required");
  }
  requireValue("bio", draft.bio);

  if (draft.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
    add("email", "invalid");
  }
  if (draft.linkedin_url?.trim() && !isValidLinkedInProfileUrl(draft.linkedin_url.trim())) {
    add("linkedin_url", "invalid");
  }

  const { profession, country, idTypes, savedPersonalId } = context;
  if (profession?.requires_credentials) {
    requireValue("registration_authority", draft.registration_authority);
    requireValue("registration_number", draft.registration_number);
    requireValue("registration_issued_on", draft.registration_issued_on);
    checkDate("registration_issued_on", draft.registration_issued_on);
    if (country?.requires_expiry) {
      requireValue("registration_expires_on", draft.registration_expires_on);
    }
    checkDate("registration_expires_on", draft.registration_expires_on);
    checkExpiry(
      "registration_expires_on",
      draft.registration_issued_on,
      draft.registration_expires_on,
    );
    country?.extra_fields.forEach((field) => {
      if (field.required) {
        requireValue(`extra.${field.key}`, String(draft.extra?.[field.key] ?? ""));
      }
    });
    if (country?.requires_license_document) {
      requireValue("license_document_id", draft.license_document_id);
    }
  } else if (profession) {
    requireValue("certification_name", draft.certification_name);
    requireValue("issuing_organization", draft.issuing_organization);
    requireValue("certificate_document_id", draft.certificate_document_id);
    checkDate("certification_issued_on", draft.certification_issued_on);
    checkDate("certification_expires_on", draft.certification_expires_on);
    checkExpiry(
      "certification_expires_on",
      draft.certification_issued_on,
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
