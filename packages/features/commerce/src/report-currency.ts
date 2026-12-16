import type { CommerceJsonValue, CommerceRecord } from "./common.types";

export type ReportBaseCurrencyStatus = "consistent" | "mixed" | "unknown";

/** Uses the backend's mixed-currency flag and falls back to verifiable row data. */
export function shouldGroupBaseCurrencyTotals(
  mixedBaseCurrencies: boolean | undefined,
  rows: readonly CommerceRecord[],
  reportBaseCurrency: string | null | undefined,
  totalRows: number,
): boolean {
  const status = getReportBaseCurrencyStatus(rows, reportBaseCurrency ?? undefined, totalRows);
  if (mixedBaseCurrencies === true || status === "mixed") return true;
  if (mixedBaseCurrencies === false && normalizeCurrency(reportBaseCurrency)) return false;
  return status !== "consistent";
}

/** Determines whether every report payment row uses the current base currency. */
export function getReportBaseCurrencyStatus(
  rows: readonly CommerceRecord[],
  reportBaseCurrency: string | undefined,
  totalRows: number,
): ReportBaseCurrencyStatus {
  const expectedCurrency = normalizeCurrency(reportBaseCurrency);
  if (!expectedCurrency) return "unknown";

  const rowCurrencies: string[] = [];
  for (const row of rows) {
    const currency = normalizeCurrency(row.base_currency);
    if (!currency) return "unknown";
    rowCurrencies.push(currency);
  }

  if (new Set(rowCurrencies).size > 1 || rowCurrencies.some((currency) => currency !== expectedCurrency)) {
    return "mixed";
  }
  if (!Number.isInteger(totalRows) || totalRows !== rows.length) return "unknown";
  return "consistent";
}

/** Omits selected fields from a report record before displaying ambiguous aggregates. */
export function omitReportFields(record: CommerceRecord, fields: readonly string[]): CommerceRecord {
  const omitted = new Set(fields);
  const visible: Record<string, CommerceJsonValue> = {};
  for (const [key, value] of Object.entries(record)) {
    if (!omitted.has(key)) visible[key] = value;
  }
  return visible;
}

function normalizeCurrency(value: CommerceJsonValue | undefined): string | null {
  return typeof value === "string" && value.trim() ? value.trim().toUpperCase() : null;
}
