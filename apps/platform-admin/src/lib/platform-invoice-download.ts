/** Accepts only the documented invoice PDF download route with a UUID identifier. */
export function isPlatformInvoiceDownloadPath(path: readonly string[]): boolean {
  return path.length === 3 && path[0] === "invoices" && isUuid(path[1]) && path[2] === "download";
}

/** Accepts only the documented payment-agreement PDF download route with a UUID identifier. */
export function isPlatformPaymentAgreementDownloadPath(path: readonly string[]): boolean {
  return path.length === 4 && path[0] === "billing" && path[1] === "agreements" && isUuid(path[2]) && path[3] === "pdf";
}

/** Builds safe no-store headers for an authenticated PDF response or an upstream error body. */
export function buildPlatformInvoiceDownloadHeaders(invoiceId: string, upstreamHeaders: Headers, successful: boolean): Headers | null {
  return buildPlatformPdfDownloadHeaders("invoice", invoiceId, upstreamHeaders, successful);
}

/** Builds safe no-store headers for an authenticated payment-agreement PDF response or an upstream error body. */
export function buildPlatformPaymentAgreementDownloadHeaders(agreementId: string, upstreamHeaders: Headers, successful: boolean): Headers | null {
  return buildPlatformPdfDownloadHeaders("payment-agreement", agreementId, upstreamHeaders, successful);
}

function buildPlatformPdfDownloadHeaders(filePrefix: "invoice" | "payment-agreement", resourceId: string, upstreamHeaders: Headers, successful: boolean): Headers | null {
  const headers = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  if (successful) {
    const contentType = upstreamHeaders.get("content-type") ?? "";
    if (!/^application\/pdf(?:\s*;|$)/i.test(contentType)) return null;
    headers.set("Content-Type", "application/pdf");
    headers.set("Content-Disposition", `attachment; filename="${filePrefix}-${resourceId}.pdf"`);
    return headers;
  }

  const contentType = upstreamHeaders.get("content-type");
  if (contentType && /^(application\/(?:json|problem\+json)|text\/plain)(?:\s*;|$)/i.test(contentType)) {
    headers.set("Content-Type", contentType);
  }
  const retryAfter = upstreamHeaders.get("retry-after");
  if (retryAfter && /^\d{1,6}$/.test(retryAfter)) headers.set("Retry-After", retryAfter);
  return headers;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
