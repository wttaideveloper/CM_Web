import type { CouponListParams, InvoiceListParams, InvoiceResponse, InvoiceTemplateResponse, RefundListParams, RefundResponse } from "@ihp/commerce";

export const ENTERPRISE_FINANCE_PAGE_SIZE = 25;

export type EnterpriseRefundFilters = {
  status: string;
  paymentId: string;
  dateFrom: string;
  dateTo: string;
  overdue: string;
};

/** Seeds the supported payment filter from module-to-Finance navigation. */
export function enterpriseRefundFiltersFromQuery(query: { get: (key: string) => string | null }): EnterpriseRefundFilters {
  return {
    status: "",
    paymentId: query.get("payment_id") ?? "",
    dateFrom: "",
    dateTo: "",
    overdue: "",
  };
}

export type EnterpriseInvoiceFilters = {
  documentType: "" | "invoice" | "credit_note" | "debit_note";
  paymentId: string;
  search: string;
  dateFrom: string;
  dateTo: string;
};

/** Converts date-only invoice filters into inclusive UTC boundaries. */
export function enterpriseInvoiceDateTime(value: string, endOfDay = false): string | undefined {
  if (!value) return undefined;
  const timestamp = Date.parse(`${value}${endOfDay ? "T23:59:59.999Z" : "T00:00:00.000Z"}`);
  return Number.isNaN(timestamp) ? undefined : new Date(timestamp).toISOString();
}

/** Builds documented Refund filters without a browser-controlled tenant identifier. */
export function buildEnterpriseRefundParams(filters: EnterpriseRefundFilters, page: number): RefundListParams {
  return {
    page,
    page_size: ENTERPRISE_FINANCE_PAGE_SIZE,
    status: filters.status || undefined,
    payment_id: filters.paymentId.trim() || undefined,
    date_from: filters.dateFrom || undefined,
    date_to: filters.dateTo || undefined,
    overdue: filters.overdue ? filters.overdue === "true" : undefined,
  };
}

/** Builds documented Invoice filters without a browser-controlled tenant identifier. */
export function buildEnterpriseInvoiceParams(filters: EnterpriseInvoiceFilters, page: number): InvoiceListParams {
  return {
    page,
    page_size: ENTERPRISE_FINANCE_PAGE_SIZE,
    doc_type: filters.documentType || undefined,
    payment_id: filters.paymentId.trim() || undefined,
    search: filters.search.trim() || undefined,
    date_from: enterpriseInvoiceDateTime(filters.dateFrom),
    date_to: enterpriseInvoiceDateTime(filters.dateTo, true),
  };
}

/** Creates per-account, per-tenant and per-enterprise cache keys for Enterprise financial records. */
export function enterpriseRefundsInvoicesQueryKeys(accountId: string, tenantId: string, enterpriseId: string) {
  const root = ["enterprise-commerce", accountId, tenantId, enterpriseId] as const;
  return {
    refunds: (params: RefundListParams) => [...root, "refunds", "list", params] as const,
    refund: (refundId: string) => [...root, "refunds", "detail", refundId] as const,
    invoices: (params: InvoiceListParams) => [...root, "invoices", "list", params] as const,
    invoice: (invoiceId: string) => [...root, "invoices", "detail", invoiceId] as const,
    invoiceTemplates: [...root, "invoices", "templates"] as const,
    coupons: {
      all: [...root, "coupons"] as const,
      list: (params: CouponListParams) => [...root, "coupons", "list", params] as const,
    },
  };
}

function assertRecordTenant<T extends { tenant_id?: string | null }>(
  record: T,
  authenticatedTenantId: string,
  kind: string,
  allowNullTenant = false,
): T {
  if (
    record.tenant_id !== undefined
    && record.tenant_id !== null
    && record.tenant_id !== authenticatedTenantId
  ) {
    throw new Error(`The ${kind} response did not match the authenticated tenant scope.`);
  }
  if (record.tenant_id === null && !allowNullTenant) {
    throw new Error(`The ${kind} response did not match the authenticated tenant scope.`);
  }
  return record;
}

function assertListTenant<T extends { items: readonly { tenant_id?: string | null }[] }>(
  response: T,
  authenticatedTenantId: string,
  kind: string,
  allowNullTenant = false,
): T {
  response.items.forEach((record) => assertRecordTenant(record, authenticatedTenantId, kind, allowNullTenant));
  return response;
}

export const assertEnterpriseRefundTenant = <T extends RefundResponse>(refund: T, tenantId: string): T => assertRecordTenant(refund, tenantId, "refund");
export const assertEnterpriseRefundListTenant = <T extends { items: readonly RefundResponse[] }>(response: T, tenantId: string): T => assertListTenant(response, tenantId, "refund");
export const assertEnterpriseInvoiceTenant = <T extends InvoiceResponse>(invoice: T, tenantId: string): T => assertRecordTenant(invoice, tenantId, "invoice", true);
export const assertEnterpriseInvoiceListTenant = <T extends { items: readonly InvoiceResponse[] }>(response: T, tenantId: string): T => assertListTenant(response, tenantId, "invoice", true);

/** Platform-default templates use a null tenant; tenant-specific templates must match the session tenant. */
export function assertEnterpriseInvoiceTemplateTenant<T extends InvoiceTemplateResponse>(template: T, tenantId: string): T {
  if (template.tenant_id !== undefined && template.tenant_id !== null && template.tenant_id !== tenantId) {
    throw new Error("The invoice template response did not match the authenticated tenant scope.");
  }
  return template;
}

export function hasEnterpriseFinanceScope(accountId: string | null, tenantId: string | null, enterpriseId: string | null): boolean {
  return Boolean(accountId && tenantId && enterpriseId);
}

/** Validates paginated list envelopes and falls back only to the requested page metadata. */
export function normalizeEnterpriseFinancePage<T>(value: unknown, requestedPage: number, requestedPageSize: number): { items: readonly T[]; total: number; page: number; page_size: number } {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("The Finance service returned an invalid list response.");
  const response = value as Record<string, unknown>;
  const nestedData = isRecord(response.data) ? response.data : null;
  const recordArrays = [response.items, response.invoices, response.records, response.results, response.list]
    .find((candidate) => Array.isArray(candidate));
  const nestedRecordArrays = nestedData
    ? [nestedData.items, nestedData.invoices, nestedData.records, nestedData.results, nestedData.list]
      .find((candidate) => Array.isArray(candidate))
    : null;
  const items = recordArrays
    ?? nestedRecordArrays
    ?? (Array.isArray(response.data) ? response.data : null);
  if (!items) {
    throw new Error("The Finance service returned an invalid list response.");
  }

  const pagination = isRecord(response.pagination)
    ? response.pagination
    : isRecord(response.meta)
      ? response.meta
      : isRecord(nestedData?.pagination)
        ? nestedData.pagination
        : isRecord(nestedData?.meta)
          ? nestedData.meta
          : null;
  const totalCandidate = pagination?.total
    ?? pagination?.count
    ?? nestedData?.total
    ?? nestedData?.count
    ?? response.total
    ?? response.count
    ?? response.length;
  if (!isNonNegativeInteger(totalCandidate)) {
    throw new Error("The Finance service returned an invalid list response.");
  }

  const pageCandidate = pagination?.page
    ?? nestedData?.page
    ?? response.page;
  const pageSizeCandidate = pagination?.page_size
    ?? pagination?.limit
    ?? pagination?.size
    ?? pagination?.per_page
    ?? nestedData?.page_size
    ?? nestedData?.limit
    ?? nestedData?.size
    ?? nestedData?.per_page
    ?? response.page_size
    ?? response.limit
    ?? response.size
    ?? response.per_page;
  const page = normalizePositiveInteger(pageCandidate) ?? requestedPage;
  const pageSize = normalizePositiveInteger(pageSizeCandidate) ?? requestedPageSize;
  const total = normalizeNonNegativeInteger(totalCandidate);
  if (total === null) throw new Error("The Finance service returned an invalid list response.");
  return { items: items as T[], total, page, page_size: pageSize };
}

/** Returns a finite display-page count, preserving a page for valid empty results. */
export function enterpriseFinancePageCount(total: number, pageSize: number): number {
  if (!Number.isFinite(total) || total < 0 || !Number.isFinite(pageSize) || pageSize < 1) return 1;
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Keeps decimal amounts exact and labels them only with their backend-supplied currency. */
export function enterpriseFinanceAmount(amount: string | null | undefined, currency: string | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") return "Not supplied";
  return currency ? `${amount} ${currency}` : amount;
}

/** Formats a backend date for display while preserving unparseable source text. */
export function enterpriseFinanceDate(value: string | null | undefined): string {
  if (!value) return "Not supplied";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

/** Uses a supplied backend status label or preserves unknown backend statuses readably. */
export function enterpriseRefundStatusLabel(refund: RefundResponse): string {
  return refund.status_label?.trim() || refund.status.replace(/[_-]+/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

/** Maps HTTP errors to distinct localized UI states without treating failures as empty results. */
export function enterpriseFinanceErrorKey(error: unknown): "unauthorized" | "forbidden" | "notFound" | "loadError" {
  if (!(error instanceof Error) || !("status" in error) || typeof error.status !== "number") return "loadError";
  if (error.status === 401) return "unauthorized";
  if (error.status === 403) return "forbidden";
  if (error.status === 404) return "notFound";
  return "loadError";
}

function normalizePositiveInteger(value: unknown): number | null {
  return normalizeInteger(value, true);
}

function normalizeNonNegativeInteger(value: unknown): number | null {
  return normalizeInteger(value, false);
}

function normalizeInteger(value: unknown, positive: boolean): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) && (positive ? value > 0 : value >= 0) ? value : null;
  }
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && (positive ? parsed > 0 : parsed >= 0) ? parsed : null;
}

function isNonNegativeInteger(value: unknown): boolean {
  return normalizeNonNegativeInteger(value) !== null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
