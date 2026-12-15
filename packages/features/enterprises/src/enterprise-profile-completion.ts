import type { EnterpriseDto } from "./types/enterprise.types";

export type EnterpriseProfileField = "description" | "phone" | "category" | "address" | "primaryContactName";

const PROFILE_FIELDS: readonly EnterpriseProfileField[] = [
  "description",
  "phone",
  "category",
  "address",
  "primaryContactName",
];

function hasText(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/** Returns the significant Enterprise profile fields that are still empty. */
export function getMissingEnterpriseProfileFields(enterprise: EnterpriseDto): EnterpriseProfileField[] {
  const values: Record<EnterpriseProfileField, boolean> = {
    description: hasText(enterprise.business_description || enterprise.description),
    phone: hasText(enterprise.business_phone),
    category: hasText(enterprise.business_category),
    address: hasText(enterprise.business_address || enterprise.registered_address),
    primaryContactName: hasText(enterprise.primary_contact_name),
  };

  return PROFILE_FIELDS.filter((field) => !values[field]);
}

/** Determines whether the optional reminder should be shown to an authorized editor. */
export function shouldShowEnterpriseProfileReminder(
  enterprise: EnterpriseDto,
  canEdit: boolean,
  dismissed: boolean,
): boolean {
  return canEdit && !dismissed && getMissingEnterpriseProfileFields(enterprise).length >= 3;
}
