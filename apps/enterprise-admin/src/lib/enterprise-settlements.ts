import type {
  SettlementConfigResponse,
  SettlementConfigUpdatePayload,
  SettlementListParams,
  SettlementPayoutAccount,
  SettlementPaymentGateway,
  SettlementResponse,
  SettlementSchedule,
} from "@ihp/commerce";

export const ENTERPRISE_SETTLEMENT_PAGE_SIZE = 25;

/** Gateway options supported by PUT /settlements/config. */
export const ENTERPRISE_SETTLEMENT_GATEWAYS: readonly SettlementPaymentGateway[] = ["stripe", "razorpay", "paypal", "plaid", "test"];

export type EnterpriseSettlementFilters = { status: string; dateFrom: string; dateTo: string };

/** Editable merchant settlement configuration form state. */
export interface SettlementConfigFormState {
  schedule: SettlementSchedule;
  weekday: string;
  monthDay: string;
  currency: string;
  minPayout: string;
  paymentGateway: SettlementPaymentGateway | "";
  bankName: string;
  holder: string;
  accountLast4: string;
  ifsc: string;
  routing: string;
  swift: string;
}

const VALID_SCHEDULES: readonly SettlementSchedule[] = ["daily", "weekly", "monthly"];

/** Checks a selected gateway against the deployed settlement configuration contract. */
export function isEnterpriseSettlementGateway(value: string): value is SettlementPaymentGateway {
  return ENTERPRISE_SETTLEMENT_GATEWAYS.some((gateway) => gateway === value);
}

function stringField(record: Record<string, unknown> | null | undefined, key: string): string {
  const value = record?.[key];
  return typeof value === "string" ? value : "";
}

/** Builds editable settlement configuration form state from the backend response. */
export function createSettlementConfigFormState(config: SettlementConfigResponse): SettlementConfigFormState {
  const schedule = VALID_SCHEDULES.includes(config.schedule as SettlementSchedule)
    ? (config.schedule as SettlementSchedule)
    : "weekly";
  const account = config.payout_account ?? null;
  return {
    schedule,
    weekday: String(Number.isInteger(config.weekday) ? config.weekday : 0),
    monthDay: String(Number.isInteger(config.month_day) ? config.month_day : 1),
    currency: config.currency?.trim().toUpperCase() || "INR",
    minPayout: config.min_payout?.trim() || "0.00",
    paymentGateway: config.payment_gateway ?? "",
    bankName: stringField(account, "bank_name"),
    holder: stringField(account, "holder"),
    accountLast4: stringField(account, "account_last4"),
    ifsc: stringField(account, "ifsc"),
    routing: stringField(account, "routing"),
    swift: stringField(account, "swift"),
  };
}

/** Validates merchant settlement configuration fields before submitting to PUT /settlements/config. */
export function validateSettlementConfigForm(form: SettlementConfigFormState): string | null {
  if (!VALID_SCHEDULES.includes(form.schedule)) return "Select a valid payout schedule.";
  if (form.schedule === "weekly") {
    const weekday = Number(form.weekday);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return "Weekday must be between 0 (Monday) and 6 (Sunday).";
  }
  if (form.schedule === "monthly") {
    const monthDay = Number(form.monthDay);
    if (!Number.isInteger(monthDay) || monthDay < 1 || monthDay > 28) return "Month day must be between 1 and 28.";
  }
  if (!/^[A-Za-z]{3}$/.test(form.currency.trim())) return "Currency must be a 3-letter ISO code (e.g. INR, USD).";
  const minPayout = form.minPayout.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(minPayout)) return "Minimum payout must be a non-negative amount (e.g. 500.00).";
  const last4 = form.accountLast4.trim();
  if (last4 && !/^\d{4}$/.test(last4)) {
    return "Account last 4 digits must contain exactly 4 digits. Never enter a full bank account number.";
  }
  return null;
}

/** Builds the partial update and includes gateway assignment only when Open Mode is confirmed. */
export function buildSettlementConfigUpdatePayload(
  form: SettlementConfigFormState,
  options: { includePaymentGateway?: boolean } = {},
): SettlementConfigUpdatePayload {
  const bankName = form.bankName.trim();
  const holder = form.holder.trim();
  const accountLast4 = form.accountLast4.trim();
  const ifsc = form.ifsc.trim();
  const routing = form.routing.trim();
  const swift = form.swift.trim();
  const hasAnyAccountField = Boolean(bankName || holder || accountLast4 || ifsc || routing || swift);

  const payoutAccount: SettlementPayoutAccount | null = hasAnyAccountField
    ? {
        bank_name: bankName || null,
        holder: holder || null,
        account_last4: accountLast4 || null,
        ifsc: ifsc || null,
        routing: routing || null,
        swift: swift || null,
      }
    : null;

  return {
    schedule: form.schedule,
    weekday: Number(form.weekday),
    month_day: Number(form.monthDay),
    currency: form.currency.trim().toUpperCase(),
    min_payout: form.minPayout.trim(),
    payout_account: payoutAccount,
    ...(options.includePaymentGateway ? { payment_gateway: form.paymentGateway || null } : {}),
  };
}

/** Builds the deployed page-based list request; tenant scope is always session-derived. */
export function buildEnterpriseSettlementParams(filters: EnterpriseSettlementFilters, page: number): SettlementListParams {
  return {
    page,
    page_size: ENTERPRISE_SETTLEMENT_PAGE_SIZE,
    status: filters.status.trim() || undefined,
    date_from: settlementDateBound(filters.dateFrom, false),
    date_to: settlementDateBound(filters.dateTo, true),
  };
}

function settlementDateBound(value: string, endOfDay: boolean): string | undefined {
  const date = value.trim();
  if (!date) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  return `${date}T${endOfDay ? "23:59:59.999999" : "00:00:00"}`;
}

export function normalizeEnterpriseSettlementPage(value: unknown, requestedPage: number): { items: readonly SettlementResponse[]; total: number; page: number; page_size: number } {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("The Settlement service returned an invalid list response.");
  const response = value as Record<string, unknown>;
  if (!Array.isArray(response.items) || typeof response.total !== "number" || !Number.isFinite(response.total) || response.total < 0) {
    throw new Error("The Settlement service returned an invalid list response.");
  }
  const page = positiveInteger(response.page) ? response.page : requestedPage;
  const pageSize = positiveInteger(response.page_size) ? response.page_size : ENTERPRISE_SETTLEMENT_PAGE_SIZE;
  return { items: response.items as SettlementResponse[], total: response.total, page, page_size: pageSize };
}

/** Settlement caches cannot be shared across signed-in accounts or selected enterprises. */
export function enterpriseSettlementQueryKeys(accountId: string, tenantId: string, enterpriseId: string) {
  const root = ["enterprise-commerce", accountId, tenantId, enterpriseId, "settlements"] as const;
  return {
    list: (params: SettlementListParams) => [...root, "list", params] as const,
    detail: (settlementId: string) => [...root, "detail", settlementId] as const,
    config: [...root, "config"] as const,
  };
}

export function settlementConfigMatchesTenant(config: { tenant_id?: string | null } | null | undefined, authenticatedTenantId: string | null): boolean {
  return Boolean(authenticatedTenantId && config?.tenant_id && config.tenant_id === authenticatedTenantId);
}

export function assertSettlementTenant<T extends { tenant_id: string }>(settlement: T, authenticatedTenantId: string): T {
  if (settlement.tenant_id !== authenticatedTenantId) throw new Error("The settlement response did not match the authenticated tenant scope.");
  return settlement;
}

export function assertSettlementListTenant<T extends { items: readonly { tenant_id: string }[] }>(response: T, authenticatedTenantId: string): T {
  return { ...response, items: response.items.map((item) => assertSettlementTenant(item, authenticatedTenantId)) };
}

export function hasEnterpriseSettlementScope(accountId: string | null, tenantId: string | null, enterpriseId: string | null): boolean {
  return Boolean(accountId && tenantId && enterpriseId);
}

export function settlementStatusLabel(status: string): string {
  const normalized = status.trim().toLowerCase();
  const labels: Record<string, string> = {
    pending: "Pending",
    processing: "Processing",
    paid: "Paid",
    completed: "Completed",
    failed: "Failed",
    cancelled: "Cancelled",
    canceled: "Cancelled",
    on_hold: "On hold",
    review: "Review required",
  };
  return labels[normalized] ?? status.replace(/[_-]+/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

/** Uses the backend display reference, falling back to the resource ID without changing detail routing. */
export function settlementListReference(reference: string | null | undefined, id: string): string {
  return reference?.trim() || id;
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}
