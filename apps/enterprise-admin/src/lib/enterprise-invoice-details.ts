export type InvoiceSnapshotField = {
  label: string;
  value: string;
};

const SNAPSHOT_LABELS: Readonly<Record<string, string>> = {
  name: "Name",
  email: "Email",
  address_line1: "Address line 1",
  address_line2: "Address line 2",
  city: "City",
  state: "State",
  postal_code: "Postal code",
  country: "Country",
  tax_id: "Tax ID",
  tax_id_label: "Tax ID label",
  is_business: "Business account",
};

const SNAPSHOT_FIELD_ORDER = [
  "name",
  "email",
  "address_line1",
  "address_line2",
  "city",
  "state",
  "postal_code",
  "country",
  "tax_id",
  "tax_id_label",
  "is_business",
] as const;

function displayValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return null;
}

/** Converts invoice billing/seller snapshots into readable field rows. */
export function formatInvoiceSnapshotFields(record: object): readonly InvoiceSnapshotField[] {
  const source = record as Record<string, unknown>;
  const orderedKeys = new Set<string>();

  for (const key of SNAPSHOT_FIELD_ORDER) {
    const value = displayValue(source[key]);
    if (value !== null) {
      orderedKeys.add(key);
    }
  }

  for (const key of Object.keys(source)) {
    if (!orderedKeys.has(key) && !["lines", "taxes", "tax_snapshot"].includes(key)) {
      orderedKeys.add(key);
    }
  }

  return [...orderedKeys].flatMap((key) => {
    const value = displayValue(source[key]);
    if (value === null) return [];
    return [{ label: SNAPSHOT_LABELS[key] ?? humanizeSnapshotKey(key), value }];
  });
}

function humanizeSnapshotKey(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  if (!words) return "Value";
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}
