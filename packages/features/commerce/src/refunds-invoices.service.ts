import { commerceGet, commerceGetResponse, commercePathSegment, commercePost, commercePut, type CommerceRequestOptions } from "./commerce-client";
import type { CommerceJsonValue } from "./common.types";
import { CommerceApiError } from "./commerce-response";
import type { DebitNoteCreatePayload, InvoiceListParams, InvoiceListResponse, InvoiceResponse, InvoiceTemplateParams, InvoiceTemplateResponse, RefundListParams, RefundListResponse, RefundResponse } from "./refunds-invoices.types";

/** Lists refunds using the documented status, tenant, payment and date filters. */
export function listRefunds(params: RefundListParams = {}, options?: CommerceRequestOptions): Promise<RefundListResponse> {
  return commerceGet<RefundListResponse>("/refunds", params, options);
}

/** Retrieves one refund by its documented UUID identifier. */
export function getRefund(refundId: string, options?: CommerceRequestOptions): Promise<RefundResponse> {
  return commerceGet<RefundResponse>(`/refunds/${commercePathSegment(refundId, "refundId")}`, undefined, options);
}

/** Lists invoices, credit notes and debit notes with documented filters. */
export function listInvoices(params: InvoiceListParams = {}, options?: CommerceRequestOptions): Promise<InvoiceListResponse> {
  return commerceGet<InvoiceListResponse>("/invoices", params, options);
}

/** Retrieves one invoice document by its documented UUID identifier. */
export function getInvoice(invoiceId: string, options?: CommerceRequestOptions): Promise<InvoiceResponse> {
  return commerceGet<InvoiceResponse>(`/invoices/${commercePathSegment(invoiceId, "invoiceId")}`, undefined, options);
}

/** Retrieves an existing invoice or recovers the invoice for a paid payment that lacks one. */
export function generateInvoice(paymentId: string, options?: CommerceRequestOptions): Promise<InvoiceResponse> {
  return commercePost<InvoiceResponse, { payment_id: string }>("/invoices/generate", { payment_id: commercePathSegment(paymentId, "paymentId") }, options);
}

/** Creates an immutable debit note against an invoice (Super Admin or authenticated merchant). */
export function createInvoiceDebitNote(
  invoiceId: string,
  payload: DebitNoteCreatePayload,
  options?: CommerceRequestOptions,
): Promise<InvoiceResponse> {
  return commercePost<InvoiceResponse, DebitNoteCreatePayload>(
    `/invoices/${commercePathSegment(invoiceId, "invoiceId")}/debit-notes`,
    payload,
    options,
  );
}

/** Retrieves the platform or enterprise invoice template configuration. */
export function getInvoiceTemplates(params: InvoiceTemplateParams = {}, options?: CommerceRequestOptions): Promise<InvoiceTemplateResponse> {
  return commerceGet<InvoiceTemplateResponse>("/invoices/templates", params, options);
}

/** Downloads one immutable invoice PDF through the configured authenticated application transport. */
export async function downloadInvoicePdf(invoiceId: string, options?: CommerceRequestOptions): Promise<Blob> {
  const response = await commerceGetResponse(
    `/invoices/${commercePathSegment(invoiceId, "invoiceId")}/download`,
    undefined,
    { ...options, accept: "application/pdf" },
  );
  if (!/^application\/pdf(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) {
    throw new CommerceApiError(502, "The invoice service did not return a PDF.");
  }
  return response.blob();
}

/** Emails an invoice to the customer (POST /invoices/{id}/email). */
export function emailInvoice(invoiceId: string, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, Record<string, never>>(`/invoices/${commercePathSegment(invoiceId, "invoiceId")}/email`, {}, options);
}

/** Approves or rejects a refund (POST /refunds/{id}/decision). */
export function decideRefund(
  refundId: string,
  payload: { decision: "approve" | "reject"; note?: string; reason?: string },
  options?: CommerceRequestOptions,
): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, typeof payload>(`/refunds/${commercePathSegment(refundId, "refundId")}/decision`, payload, options);
}

/** Retries a gateway refund (POST /refunds/{id}/retry). */
export function retryRefund(refundId: string, options?: CommerceRequestOptions): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, Record<string, never>>(`/refunds/${commercePathSegment(refundId, "refundId")}/retry`, {}, options);
}

/** Marks a refund as completed manually (Super Admin only, POST /refunds/{id}/complete-manual). */
export function completeRefundManually(
  refundId: string,
  payload: { bank_reference: string },
  options?: CommerceRequestOptions,
): Promise<CommerceJsonValue> {
  return commercePost<CommerceJsonValue, typeof payload>(`/refunds/${commercePathSegment(refundId, "refundId")}/complete-manual`, payload, options);
}

/** Updates invoice template configuration (PUT /invoices/templates). */
export function updateInvoiceTemplate(
  payload: Partial<InvoiceTemplateResponse>,
  options?: CommerceRequestOptions,
): Promise<InvoiceTemplateResponse> {
  return commercePut<InvoiceTemplateResponse, Partial<InvoiceTemplateResponse>>("/invoices/templates", payload, options);
}
