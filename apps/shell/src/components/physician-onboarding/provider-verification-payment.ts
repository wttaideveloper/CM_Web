import { authenticatedFetch } from "@ihp/auth";

export type VerificationPaymentGateway =
  | "stripe"
  | "razorpay"
  | "paypal"
  | "test";

export interface VerificationPaymentRequest {
  purchase_type: "provider_verification";
  purchase_id: string;
  currency: string;
  billing: {
    name: string;
    email: string;
    country: string;
    state?: string;
    city?: string;
    postal_code?: string;
    address_line1?: string;
    address_line2?: string;
    tax_id?: string;
    is_business: boolean;
  };
}

/** Backend-calculated tax metadata included in a payment quote. */
export interface VerificationPaymentTaxSummary {
  provider?: string;
  tax_source?: string;
  calculation_id?: string | null;
  tax_exempt?: boolean;
  reverse_charge?: boolean;
}

export interface VerificationPaymentQuote {
  gateway: VerificationPaymentGateway;
  quote_key?: string | null;
  item_currency?: string;
  charge_currency: string;
  exchange_rate?: string | number;
  rate_updated_at?: string | null;
  subtotal_amount?: string | number;
  tax_amount?: string | number;
  total_amount?: string | number;
  charge_subtotal?: string | number;
  charge_total: string | number;
  charge_tax: string | number;
  description: string;
  tax_breakdown?: readonly Record<string, unknown>[];
  warnings?: readonly string[];
  quote_expires_at?: string | null;
  tax?: VerificationPaymentTaxSummary | null;
}

export interface VerificationPaymentCreated {
  payment: {
    id: string;
    status: string;
  };
  checkout: Record<string, unknown> & {
    gateway: VerificationPaymentGateway;
  };
}

export interface VerificationPaymentResult {
  id: string;
  status: string;
}

export type VerificationBillingField =
  | "name"
  | "email"
  | "country"
  | "state"
  | "city"
  | "postal_code"
  | "address_line1"
  | "address_line2"
  | "tax_id"
  | "is_business";

export type VerificationBillingValidationKind = "required" | "invalid";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class VerificationPaymentApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly missing: readonly string[];
  readonly field: VerificationBillingField | null;
  readonly validationKind: VerificationBillingValidationKind | null;

  constructor(
    message: string,
    status: number,
    code: string | null = null,
    missing: readonly string[] = [],
    field: VerificationBillingField | null = null,
    validationKind: VerificationBillingValidationKind | null = null,
  ) {
    super(message);
    this.name = "VerificationPaymentApiError";
    this.status = status;
    this.code = code;
    this.missing = missing;
    this.field = field;
    this.validationKind = validationKind;
  }
}

const BILLING_FIELD_LABELS: Record<VerificationBillingField, string> = {
  name: "name",
  email: "email",
  country: "country",
  state: "state / region",
  city: "city",
  postal_code: "postal code",
  address_line1: "address line 1",
  address_line2: "address line 2",
  tax_id: "business tax ID",
  is_business: "business customer",
};
const BILLING_FIELDS = Object.keys(BILLING_FIELD_LABELS);

function isVerificationBillingField(
  value: string,
): value is VerificationBillingField {
  return BILLING_FIELDS.includes(value);
}

function readBillingValidationError(
  detail: unknown,
): { field: VerificationBillingField; kind: VerificationBillingValidationKind } | null {
  if (!Array.isArray(detail)) return null;
  for (const issue of detail) {
    if (!isRecord(issue) || !Array.isArray(issue.loc)) continue;
    const billingIndex = issue.loc.findIndex((part) => part === "billing");
    const field = issue.loc[billingIndex + 1];
    if (billingIndex < 0 || typeof field !== "string" || !isVerificationBillingField(field)) {
      continue;
    }
    return {
      field,
      kind: issue.type === "missing" ? "required" : "invalid",
    };
  }
  return null;
}

function responseError(payload: unknown, status: number): VerificationPaymentApiError {
  let code: string | null = null;
  let missing: readonly string[] = [];
  if (isRecord(payload)) {
    const detail = payload.detail;
    if (status === 422) {
      const validation = readBillingValidationError(detail);
      if (validation) {
        const label = BILLING_FIELD_LABELS[validation.field];
        const message = validation.kind === "required"
          ? `Billing ${label} is required.`
          : `Check the billing ${label}.`;
        return new VerificationPaymentApiError(
          message,
          status,
          "BILLING_ADDRESS_INCOMPLETE",
          missing,
          validation.field,
          validation.kind,
        );
      }
    }
    if (isRecord(detail)) {
      code = typeof detail.code === "string" ? detail.code : null;
      missing = Array.isArray(detail.missing)
        ? detail.missing.filter((item): item is string => typeof item === "string")
        : [];
      if (typeof detail.message === "string" && detail.message.trim()) {
        return new VerificationPaymentApiError(detail.message, status, code, missing);
      }
    }
    if (typeof detail === "string" && detail.trim()) {
      const plainCode = status === 503 ? "CHECKOUT_EXCHANGE_RATE_UNAVAILABLE" : null;
      return new VerificationPaymentApiError(detail, status, plainCode, missing);
    }
    if (typeof payload.message === "string" && payload.message.trim()) {
      return new VerificationPaymentApiError(payload.message, status, code, missing);
    }
  }
  return new VerificationPaymentApiError(`Payment request failed (HTTP ${status}).`, status, code, missing);
}

function requireRecord(value: unknown, label: string) {
  if (!isRecord(value)) throw new Error(`Invalid ${label} response from Payments.`);
  return value;
}

async function postJson<T>(
  path: string,
  payload: unknown,
  headers?: HeadersInit,
  parse?: (value: unknown) => T,
): Promise<T> {
  const response = await authenticatedFetch(`/api/payments${path}`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(payload),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw responseError(body, response.status);
  return parse ? parse(body) : (body as T);
}

function parseQuote(value: unknown): VerificationPaymentQuote {
  const record = requireRecord(value, "quote");
  if (
    !isVerificationPaymentGateway(record.gateway) ||
    typeof record.charge_currency !== "string" ||
    !["string", "number"].includes(typeof record.charge_total)
  ) {
    throw new Error("The Payments service returned an incomplete fee quote.");
  }
  const tax = isRecord(record.tax)
    ? {
        provider: typeof record.tax.provider === "string" ? record.tax.provider : undefined,
        tax_source: typeof record.tax.tax_source === "string" ? record.tax.tax_source : undefined,
        calculation_id: typeof record.tax.calculation_id === "string" || record.tax.calculation_id === null
          ? record.tax.calculation_id
          : undefined,
        tax_exempt: typeof record.tax.tax_exempt === "boolean" ? record.tax.tax_exempt : undefined,
        reverse_charge: typeof record.tax.reverse_charge === "boolean" ? record.tax.reverse_charge : undefined,
      }
    : null;
  return {
    gateway: record.gateway,
    quote_key:
      typeof record.quote_key === "string" ? record.quote_key : null,
    item_currency: typeof record.item_currency === "string" ? record.item_currency : undefined,
    charge_currency: record.charge_currency,
    exchange_rate: typeof record.exchange_rate === "string" || typeof record.exchange_rate === "number" ? record.exchange_rate : undefined,
    rate_updated_at: typeof record.rate_updated_at === "string" ? record.rate_updated_at : null,
    subtotal_amount: typeof record.subtotal_amount === "string" || typeof record.subtotal_amount === "number" ? record.subtotal_amount : undefined,
    tax_amount: typeof record.tax_amount === "string" || typeof record.tax_amount === "number" ? record.tax_amount : undefined,
    total_amount: typeof record.total_amount === "string" || typeof record.total_amount === "number" ? record.total_amount : undefined,
    charge_subtotal: typeof record.charge_subtotal === "string" || typeof record.charge_subtotal === "number" ? record.charge_subtotal : undefined,
    charge_total: record.charge_total as string | number,
    charge_tax:
      typeof record.charge_tax === "string" ||
      typeof record.charge_tax === "number"
        ? record.charge_tax
        : "0",
    description:
      typeof record.description === "string" ? record.description : "",
    tax_breakdown: Array.isArray(record.tax_breakdown)
      ? record.tax_breakdown.filter(isRecord)
      : [],
    warnings: Array.isArray(record.warnings)
      ? record.warnings.filter((item): item is string => typeof item === "string")
      : [],
    quote_expires_at: typeof record.quote_expires_at === "string" ? record.quote_expires_at : null,
    tax,
  };
}

function parseCreatedPayment(value: unknown): VerificationPaymentCreated {
  const record = requireRecord(value, "checkout");
  const payment = requireRecord(record.payment, "payment");
  const checkout = requireRecord(record.checkout, "checkout");
  if (
    typeof payment.id !== "string" ||
    !payment.id ||
    !isVerificationPaymentGateway(checkout.gateway)
  ) {
    throw new Error("The Payments service returned an incomplete checkout.");
  }
  return {
    payment: {
      id: payment.id,
      status: typeof payment.status === "string" ? payment.status : "unknown",
    },
    checkout: checkout as VerificationPaymentCreated["checkout"],
  };
}

function parseVerification(value: unknown): VerificationPaymentResult {
  const record = requireRecord(value, "verification");
  if (typeof record.id !== "string" || typeof record.status !== "string") {
    throw new Error("The Payments service returned an incomplete payment status.");
  }
  return { id: record.id, status: record.status };
}

export function getVerificationPaymentQuote(
  request: VerificationPaymentRequest,
) {
  return postJson<VerificationPaymentQuote>(
    "/quote",
    request,
    undefined,
    parseQuote,
  );
}

export function createVerificationPayment(
  request: VerificationPaymentRequest & {
    quote_key?: string | null;
    return_url: string;
  },
  idempotencyKey: string,
) {
  return postJson<VerificationPaymentCreated>(
    "",
    request,
    { "Idempotency-Key": idempotencyKey },
    parseCreatedPayment,
  );
}

/** Opens an existing unpaid payment to retrieve dynamic gateway SDK parameters. */
export async function getVerificationPaymentCheckout(
  paymentId: string,
): Promise<VerificationPaymentCreated> {
  const response = await authenticatedFetch(
    `/api/payments/${encodeURIComponent(paymentId)}/checkout`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
    },
  );
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw responseError(body, response.status);
  return parseCreatedPayment(body);
}

export function verifyVerificationPayment(
  paymentId: string,
  result: Record<string, string>,
) {
  return postJson<VerificationPaymentResult>(
    `/${encodeURIComponent(paymentId)}/verify`,
    result,
    undefined,
    parseVerification,
  );
}

export function isVerificationPaymentGateway(
  value: unknown,
): value is VerificationPaymentGateway {
  return (
    value === "stripe" ||
    value === "razorpay" ||
    value === "paypal" ||
    value === "test"
  );
}
