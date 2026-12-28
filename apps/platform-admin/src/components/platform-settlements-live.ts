import type { SettlementConfigResponse, SettlementListParams, SettlementListResponse, SettlementResponse } from "@ihp/commerce";

export type SettlementFilters = {
  tenantId: string;
  status: string;
  from: string;
  to: string;
};

export type SettlementRunResult =
  | { kind: "single"; message: string; preview: { itemsCount: number; netAmount: string; currency: string } | null }
  | { kind: "all"; businesses: number; created: number; skipped: number; failed: number };

/** Reads supported settlement filters from a dashboard drill-down URL. */
export function settlementFiltersFromQuery(query: { get: (key: string) => string | null }): SettlementFilters {
  return {
    tenantId: query.get("tenant_id") ?? "",
    status: query.get("status") ?? "",
    from: query.get("from") ?? "",
    to: query.get("to") ?? "",
  };
}

/** Builds only parameters present in the repository's settlement-list contract. */
export function buildSettlementListParams(filters: SettlementFilters, page: number, pageSize: number): SettlementListParams {
  return {
    tenant_id: filters.tenantId.trim() || undefined,
    status: filters.status.trim() || undefined,
    date_from: settlementDateBound(filters.from, false),
    date_to: settlementDateBound(filters.to, true),
    page,
    page_size: pageSize,
  };
}

function settlementDateBound(value: string, endOfDay: boolean): string | undefined {
  const date = value.trim();
  if (!date) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  return `${date}T${endOfDay ? "23:59:59.999999" : "00:00:00"}`;
}

/** Validates the documented one-enterprise and all-due response shapes before reporting success. */
export function parseSettlementRunResult(value: unknown, dryRun: boolean): SettlementRunResult {
  if (!isRecord(value)) throw new Error("Settlement run returned an invalid response.");
  if (typeof value.message === "string" && value.message.trim()) {
    if (!dryRun) return { kind: "single", message: value.message, preview: null };
    if (!("settlement" in value)) throw new Error("Settlement dry run returned an invalid response.");
    if (value.settlement === null) return { kind: "single", message: value.message, preview: null };
    if (!isRecord(value.settlement)
      || !isNonNegativeInteger(value.settlement.items_count)
      || typeof value.settlement.net_amount !== "string"
      || typeof value.settlement.currency !== "string"
      || !value.settlement.currency.trim()) {
      throw new Error("Settlement dry run returned an invalid response.");
    }
    return {
      kind: "single",
      message: value.message,
      preview: {
        itemsCount: value.settlement.items_count,
        netAmount: value.settlement.net_amount,
        currency: value.settlement.currency,
      },
    };
  }
  if (dryRun
    || !isNonNegativeInteger(value.businesses)
    || !isNonNegativeInteger(value.created)
    || !isNonNegativeInteger(value.skipped)
    || !isNonNegativeInteger(value.failed)) {
    throw new Error("Settlement run returned an invalid response.");
  }
  return {
    kind: "all",
    businesses: value.businesses,
    created: value.created,
    skipped: value.skipped,
    failed: value.failed,
  };
}

/** Offers gateway transfer only when the backend advertises the Super Admin pending-payout action. */
export function canOfferSettlementTransfer(settlement: Pick<SettlementResponse, "status" | "actions">): boolean {
  return settlement.status.trim().toLowerCase() === "pending" && settlement.actions?.includes("mark_paid") === true;
}

/** Uses authoritative total and response pagination when present, with safe request-value fallbacks. */
export function getSettlementPagination(
  response: Pick<SettlementListResponse, "items" | "total"> & Partial<Pick<SettlementListResponse, "page" | "page_size">>,
  requestedPage: number,
  requestedPageSize: number,
) {
  const page = Number.isInteger(response.page) && (response.page ?? 0) > 0 ? response.page! : requestedPage;
  const pageSize = Number.isInteger(response.page_size) && (response.page_size ?? 0) > 0 ? response.page_size! : requestedPageSize;
  const total = Number.isInteger(response.total) && response.total >= 0 ? response.total : response.items.length;
  return { page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Selects backend amount strings without parsing, formatting, summing or converting them. */
export function getSettlementAmountFields(settlement: SettlementResponse) {
  return {
    gross: settlement.gross_amount,
    refunds: settlement.refund_amount,
    commission: settlement.commission_amount,
    gatewayFees: settlement.fee_amount,
    fixedFees: settlement.fixed_fee_amount,
    net: settlement.net_amount,
  } as const;
}

/** Configuration data is queried only for a valid, explicitly selected tenant. */
export function isSettlementTenantId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.trim());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function settlementConfigMatchesTenant(config: SettlementConfigResponse, selectedTenantId: string): boolean {
  return isSettlementTenantId(selectedTenantId) && config.tenant_id === selectedTenantId.trim();
}

/** Avoid exposing arbitrary payout-account fields; this is only a presence indicator. */
export function getPayoutAccountDisplay(config: SettlementConfigResponse): "withheld" | "notSupplied" {
  return config.payout_account ? "withheld" : "notSupplied";
}

/** Returns the locale key for a supported settlement schedule without exposing backend values. */
export function getSettlementScheduleLabelKey(value: string): "scheduleDaily" | "scheduleWeekly" | "scheduleMonthly" | null {
  if (value === "daily") return "scheduleDaily";
  if (value === "weekly") return "scheduleWeekly";
  if (value === "monthly") return "scheduleMonthly";
  return null;
}

/** Maps the settlement API's Monday-first weekday index to a locale key. */
export function getSettlementWeekdayLabelKey(value: number): string | null {
  const weekdays = [
    "weekdayMonday",
    "weekdayTuesday",
    "weekdayWednesday",
    "weekdayThursday",
    "weekdayFriday",
    "weekdaySaturday",
    "weekdaySunday",
  ] as const;
  return Number.isInteger(value) && value >= 0 && value < weekdays.length ? weekdays[value] ?? null : null;
}

/** Formats a valid commission percentage for display, returning null for invalid server values. */
export function formatSettlementPercentage(value: string | null | undefined, locale?: string): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const percentage = Number(value);
  if (!Number.isFinite(percentage)) return null;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(percentage)}%`;
}

/** Returns the localized label for configured or effective currency netting. */
export function getSettlementNettingLabelKey(value: boolean | null | undefined): "nettingPerCurrency" | "nettingInSettlementCurrency" | "nettingPlatformDefault" {
  if (value === true) return "nettingPerCurrency";
  if (value === false) return "nettingInSettlementCurrency";
  return "nettingPlatformDefault";
}

export function settlementErrorKey(status: number | undefined): "sessionExpired" | "accessDenied" | "resourceNotFound" | "invalidRequest" | "dataUnavailable" {
  if (status === 401) return "sessionExpired";
  if (status === 403) return "accessDenied";
  if (status === 404) return "resourceNotFound";
  if (status === 422) return "invalidRequest";
  return "dataUnavailable";
}

/** Locale-resource keys for supported payment gateway names. */
export type SettlementGatewayLabelKey =
  | "gatewayStripe"
  | "gatewayRazorpay"
  | "gatewayPaypal"
  | "gatewayPlaid"
  | "gatewayTest";

/** Locale-resource keys for supported payment gateway sources. */
export type SettlementGatewaySourceLabelKey = "gatewaySourceEnterprise" | "gatewaySourcePlatformDefault";

/** Human-readable gateway presentation derived from the platform policy and enterprise configuration. */
export interface SettlementGatewayPresentation {
  isPlatformControlled: boolean;
  platformGatewayLabelKey: SettlementGatewayLabelKey | null;
  effectiveGatewayLabelKey: SettlementGatewayLabelKey | null;
  sourceLabelKey: SettlementGatewaySourceLabelKey | null;
}

/** Converts supported gateway identifiers to locale keys without exposing backend enum values. */
export function getSettlementGatewayLabelKey(value: string | null | undefined): SettlementGatewayLabelKey | null {
  switch (value) {
    case "stripe": return "gatewayStripe";
    case "razorpay": return "gatewayRazorpay";
    case "paypal": return "gatewayPaypal";
    case "plaid": return "gatewayPlaid";
    case "test": return "gatewayTest";
    default: return null;
  }
}

/** Converts supported gateway-source enums to locale keys. */
export function getSettlementGatewaySourceLabelKey(value: string | null | undefined): SettlementGatewaySourceLabelKey | null {
  if (value === "enterprise") return "gatewaySourceEnterprise";
  if (value === "platform_default") return "gatewaySourcePlatformDefault";
  return null;
}

/** Derives gateway mode and display labels for an enterprise settlement configuration. */
export function getSettlementGatewayPresentation(
  policy: { enterprise_gateway_selection: boolean; platform_gateway: string } | undefined,
  config: Pick<SettlementConfigResponse, "effective_payment_gateway" | "payment_gateway_source">,
): SettlementGatewayPresentation {
  return {
    isPlatformControlled: policy?.enterprise_gateway_selection === false,
    platformGatewayLabelKey: getSettlementGatewayLabelKey(policy?.platform_gateway),
    effectiveGatewayLabelKey: getSettlementGatewayLabelKey(config.effective_payment_gateway),
    sourceLabelKey: getSettlementGatewaySourceLabelKey(config.payment_gateway_source),
  };
}
