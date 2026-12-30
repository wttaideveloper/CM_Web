import type { FormAssignment } from "../../types/onboarding-form.types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeCodes(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((code): code is string => typeof code === "string")
    : [];
}

export function normalizeCollectionItems<T>(response: unknown): T[] {
  const items = Array.isArray(response)
    ? response
    : isRecord(response)
      ? response.items
      : undefined;
  return Array.isArray(items) ? items as T[] : [];
}

export function normalizeFormAssignment(value: unknown): FormAssignment {
  const assignment = isRecord(value) ? value : {};
  return {
    profession_codes: normalizeCodes(assignment.profession_codes),
    country_codes: normalizeCodes(assignment.country_codes),
    specialty_codes: normalizeCodes(assignment.specialty_codes),
    domain_codes: normalizeCodes(assignment.domain_codes),
    pillar_codes: normalizeCodes(assignment.pillar_codes),
  };
}
