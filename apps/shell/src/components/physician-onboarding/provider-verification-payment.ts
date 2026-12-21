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
    is_business: false;
  };
}

export interface VerificationPaymentQuote {
  gateway: VerificationPaymentGateway;
  quote_key?: string | null;
  charge_currency: string;
  charge_total: string | number;
  charge_tax: string | number;
  description: string;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function responseError(payload: unknown, status: number) {
  if (isRecord(payload)) {
    const detail = payload.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (isRecord(detail) && typeof detail.message === "string") {
      return detail.message;
    }
    if (typeof payload.message === "string" && payload.message.trim()) {
      return payload.message;
    }
  }
  return `Payment request failed (HTTP ${status}).`;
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
  if (!response.ok) throw new Error(responseError(body, response.status));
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
  return {
    gateway: record.gateway,
    quote_key:
      typeof record.quote_key === "string" ? record.quote_key : null,
    charge_currency: record.charge_currency,
    charge_total: record.charge_total as string | number,
    charge_tax:
      typeof record.charge_tax === "string" ||
      typeof record.charge_tax === "number"
        ? record.charge_tax
        : "0",
    description:
      typeof record.description === "string" ? record.description : "",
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
