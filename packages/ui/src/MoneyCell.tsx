import type { CSSProperties } from "react";

/** Formats decimal money strings with currency-specific precision without converting them to floating point. */
export function formatMoneyCellValue(value: string | number | null | undefined, currency?: string | null, locale?: string): string | null {
  if (value === null || value === undefined || (typeof value === "number" && !Number.isFinite(value))) return null;
  const decimalText = expandExponential(typeof value === "number" ? String(value) : value.trim());
  const match = decimalText.match(/^([+-]?)(\d+)(?:\.(\d*))?$/);
  if (!match) return null;

  const currencyCode = currency?.trim().toUpperCase() ?? "";
  const fractionDigits = getFractionDigits(currencyCode, locale);
  const fractionText = match[3] ?? "";
  const minorUnits = `${match[2]}${fractionText.slice(0, fractionDigits).padEnd(fractionDigits, "0")}`.replace(/^0+(?=\d)/, "");
  const roundedMinorUnits = (fractionText[fractionDigits] ?? "0") >= "5" ? incrementDecimalString(minorUnits) : minorUnits;
  const paddedMinorUnits = roundedMinorUnits.padStart(fractionDigits + 1, "0");
  const whole = fractionDigits > 0 ? paddedMinorUnits.slice(0, -fractionDigits) : paddedMinorUnits;
  const fractional = fractionDigits > 0 ? paddedMinorUnits.slice(-fractionDigits) : "";
  const negative = match[1] === "-";
  const integerText = formatGroupedInteger(whole, locale);
  const sign = negative
    ? createNumberFormat(locale).formatToParts(-1).find((part) => part.type === "minusSign")?.value ?? "-"
    : "";
  const fractionTextLocalized = fractionDigits > 0 ? localizeDigits(fractional, locale) : "";
  const decimalSeparator = fractionDigits > 0
    ? createNumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).formatToParts(1.1).find((part) => part.type === "decimal")?.value ?? "."
    : "";
  const amount = `${sign}${integerText}${fractionDigits > 0 ? `${decimalSeparator}${fractionTextLocalized}` : ""}`;
  return currencyCode ? `${amount} ${currencyCode}` : amount;
}

/** Renders a money amount with tabular-nums and currency-appropriate decimal places. */
export function MoneyCell({
  value,
  currency,
  className = "",
  style,
  locale,
}: {
  value: string | number | null | undefined;
  currency?: string | null;
  className?: string;
  style?: CSSProperties;
  locale?: string;
}) {
  const formatted = formatMoneyCellValue(value, currency, locale);
  if (formatted === null) {
    return <span className={`tabular-nums ${className}`} style={style}>—</span>;
  }
  return <span className={`tabular-nums ${className}`} style={style} title={formatted}>{formatted}</span>;
}

export default MoneyCell;

function getFractionDigits(currency: string, locale?: string): number {
  if (!/^[A-Z]{3}$/.test(currency)) return 2;
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

function incrementDecimalString(value: string): string {
  const digits = [...value];
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    if (digits[index] !== "9") {
      digits[index] = String(Number(digits[index]) + 1);
      return digits.join("");
    }
    digits[index] = "0";
  }
  return `1${digits.join("")}`;
}

function formatGroupedInteger(value: string, locale?: string): string {
  const formatter = createNumberFormat(locale, { maximumFractionDigits: 0, useGrouping: true });
  const parts = formatter.formatToParts(123456789012345);
  const groupSeparator = parts.find((part) => part.type === "group")?.value;
  const groupSizes = parts.filter((part) => part.type === "integer").map((part) => Array.from(part.value).length).reverse();
  if (!groupSeparator || groupSizes.length === 0) return localizeDigits(value, locale);

  const groups: string[] = [];
  let end = value.length;
  let groupIndex = 0;
  while (end > 0) {
    const groupSize = groupSizes[Math.min(groupIndex, groupSizes.length - 1)] ?? 3;
    const start = Math.max(0, end - groupSize);
    groups.unshift(value.slice(start, end));
    end = start;
    groupIndex += 1;
  }
  return groups.map((group) => localizeDigits(group, locale)).join(groupSeparator);
}

function localizeDigits(value: string, locale?: string): string {
  const formatter = createNumberFormat(locale, { maximumFractionDigits: 0, useGrouping: false });
  const localizedDigits = Array.from({ length: 10 }, (_unused, digit) => formatter.format(digit));
  return value.replace(/\d/g, (digit) => localizedDigits[Number(digit)] ?? digit);
}

function createNumberFormat(locale?: string, options: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(locale, options);
  } catch {
    return new Intl.NumberFormat(undefined, options);
  }
}

function expandExponential(value: string): string {
  const match = value.match(/^([+-]?)(\d+)(?:\.(\d*))?[eE]([+-]?\d+)$/);
  if (!match) return value;
  const sign = match[1];
  const digits = `${match[2]}${match[3] ?? ""}`;
  const decimalPosition = match[2].length + Number(match[4]);
  if (decimalPosition <= 0) return `${sign}0.${"0".repeat(-decimalPosition)}${digits}`;
  if (decimalPosition >= digits.length) return `${sign}${digits}${"0".repeat(decimalPosition - digits.length)}`;
  return `${sign}${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`;
}
