import type { TaxRegistrationEntry } from "@ihp/commerce";

/** Editable values for one tax-registration location. */
export interface EditableTaxRegistration {
  country: string;
  state: string;
  type: string;
  number: string;
  valid_until: string;
}

/** Registration types documented by the tax API. */
export const TAX_REGISTRATION_TYPES = ["gstin", "eu_vat", "gb_vat", "us_sales_tax", "other"] as const;

/** Converts backend registrations into editable form values. */
export function toEditableRegistrations(
  registrations: readonly TaxRegistrationEntry[] | null | undefined,
): EditableTaxRegistration[] {
  if (!Array.isArray(registrations)) return [];
  return registrations.map((entry) => ({
    country: entry.country ?? "",
    state: entry.state ?? "",
    type: entry.type ?? "",
    number: entry.number ?? "",
    valid_until: entry.valid_until ?? "",
  }));
}

/** Finds incomplete registration rows before submitting the form. */
export function validateTaxRegistrations(
  rows: readonly EditableTaxRegistration[],
): "invalidCountry" | "missingType" | null {
  for (const row of rows) {
    const country = row.country.trim().toUpperCase();
    const hasValues = [country, row.state, row.type, row.number, row.valid_until].some((value) => value.trim());
    if (!hasValues) continue;
    if (!/^[A-Z]{2}$/.test(country)) return "invalidCountry";
    if (!row.type.trim()) return "missingType";
  }
  return null;
}

/** Converts complete form values to the exact provider-configuration request shape. */
export function toRegistrationPayload(
  rows: readonly EditableTaxRegistration[],
): TaxRegistrationEntry[] {
  const validationError = validateTaxRegistrations(rows);
  if (validationError) throw new Error(validationError);
  return rows
    .filter((row) => /^[A-Z]{2}$/.test(row.country.trim().toUpperCase()))
    .map((row) => ({
      country: row.country.trim().toUpperCase(),
      state: row.state.trim() || null,
      type: row.type.trim(),
      number: row.number.trim() || null,
      valid_until: row.valid_until.trim() || null,
    }));
}
