import { authenticatedFetch } from "@ihp/auth";
import { API_BASE_URL } from "@ihp/shared";
import { readCommerceResponse } from "./commerce-response";
import { buildCommerceUrl, commercePathSegment } from "./commerce-url";

export type CommerceFetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface CommerceRequestOptions {
  /** Overrides the default same-origin Commerce API base for an application BFF. */
  baseUrl?: string;
  /** Uses an application-specific transport while retaining shared response handling. */
  fetcher?: CommerceFetcher;
  /** Sets the accepted representation for read-only non-JSON resources. */
  accept?: string;
  /** Adds the documented idempotency header to one state-changing request. */
  idempotencyKey?: string;
}

/**
 * Performs an authenticated, read-only Commerce request through the existing
 * cookie-backed application transport.
 */
export function commerceGet<T>(path: string, query?: object, options: CommerceRequestOptions = {}): Promise<T> {
  return commerceGetResponse(path, query, options).then((response) => readCommerceResponse<T>(response));
}

/** Performs an authenticated GET and returns the successful response for non-JSON resources. */
export async function commerceGetResponse(path: string, query?: object, options: CommerceRequestOptions = {}): Promise<Response> {
  const request = options.fetcher ?? authenticatedFetch;
  const response = await request(buildCommerceUrl(path, query, options.baseUrl ?? API_BASE_URL), {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    headers: { Accept: options.accept ?? "application/json" },
  });
  if (!response.ok) await readCommerceResponse<never>(response);
  return response;
}

/** Performs an authenticated JSON PUT request through the existing cookie-backed application transport. */
export async function commercePut<TResponse, TBody>(
  path: string,
  body: TBody,
  options: CommerceRequestOptions = {},
): Promise<TResponse> {
  const request = options.fetcher ?? authenticatedFetch;
  const response = await request(buildCommerceUrl(path, undefined, options.baseUrl ?? API_BASE_URL), {
    method: "PUT",
    cache: "no-store",
    credentials: "include",
    headers: {
      Accept: options.accept ?? "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return readCommerceResponse<TResponse>(response);
}

/** Performs an authenticated JSON POST request through the existing cookie-backed application transport. */
export async function commercePost<TResponse, TBody>(
  path: string,
  body: TBody,
  options: CommerceRequestOptions = {},
): Promise<TResponse> {
  const request = options.fetcher ?? authenticatedFetch;
  const response = await request(buildCommerceUrl(path, undefined, options.baseUrl ?? API_BASE_URL), {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: {
      Accept: options.accept ?? "application/json",
      "Content-Type": "application/json",
      ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
    },
    body: JSON.stringify(body),
  });
  return readCommerceResponse<TResponse>(response);
}

/** Performs an authenticated multipart upload without overriding the browser-generated boundary. */
export async function commerceUpload<TResponse>(
  path: string,
  body: FormData,
  options: CommerceRequestOptions = {},
): Promise<TResponse> {
  const request = options.fetcher ?? authenticatedFetch;
  const response = await request(buildCommerceUrl(path, undefined, options.baseUrl ?? API_BASE_URL), {
    method: "POST",
    cache: "no-store",
    credentials: "include",
    headers: { Accept: options.accept ?? "application/json" },
    body,
  });
  return readCommerceResponse<TResponse>(response);
}

/** Performs an authenticated JSON PATCH request through the existing cookie-backed application transport. */
export async function commercePatch<TResponse, TBody>(
  path: string,
  body: TBody,
  options: CommerceRequestOptions = {},
): Promise<TResponse> {
  const request = options.fetcher ?? authenticatedFetch;
  const response = await request(buildCommerceUrl(path, undefined, options.baseUrl ?? API_BASE_URL), {
    method: "PATCH",
    cache: "no-store",
    credentials: "include",
    headers: {
      Accept: options.accept ?? "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return readCommerceResponse<TResponse>(response);
}

/** Performs an authenticated DELETE request through the existing cookie-backed application transport. */
export async function commerceDelete<TResponse>(
  path: string,
  options: CommerceRequestOptions = {},
): Promise<TResponse | null> {
  const request = options.fetcher ?? authenticatedFetch;
  const response = await request(buildCommerceUrl(path, undefined, options.baseUrl ?? API_BASE_URL), {
    method: "DELETE",
    cache: "no-store",
    credentials: "include",
    headers: { Accept: options.accept ?? "application/json" },
  });
  if (response.status === 204) return null;
  return readCommerceResponse<TResponse>(response);
}

export { commercePathSegment };
