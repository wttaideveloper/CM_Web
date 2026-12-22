import { NextResponse, type NextRequest } from "next/server";

import { normalizeUpstreamBaseUrl, toApiV1Base } from "@ihp/shared/upstream-config";

import {
  resolveAllowedTenantApplicationUploadUrl,
  validateTenantApplicationUploadMetadata,
} from "../../../../tenant-applications/upload-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUTH_API_BASE_URL = normalizeUpstreamBaseUrl(process.env.AUTH_API_BASE_URL);
const MAX_UPSTREAM_TIMEOUT_MS = 120_000;

function jsonError(status: number, detail: string): NextResponse {
  return NextResponse.json({ detail }, { status, headers: { "Cache-Control": "no-store" } });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getAllowedShellOrigins(): Set<string> {
  const origins = new Set<string>();
  const configuredOrigin = process.env.NEXT_PUBLIC_SHELL_ORIGIN?.trim();
  if (configuredOrigin) {
    try {
      const url = new URL(configuredOrigin);
      if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return origins;
      if (process.env.NODE_ENV === "production" && url.protocol !== "https:") return origins;
      origins.add(url.origin);
    } catch {
      return origins;
    }
  } else if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
  }
  return origins;
}

function authHeaders(token: string | undefined, cookies: string | null): Headers {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (cookies) headers.set("Cookie", cookies);
  return headers;
}

/** Relays tenant document uploads through the registration API without browser-to-S3 CORS. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const origin = request.headers.get("origin");
  if (!origin || !getAllowedShellOrigins().has(origin)) {
    return jsonError(403, "The upload request origin is not allowed.");
  }

  const token = request.cookies.get("access_token")?.value;
  if (!AUTH_API_BASE_URL) return jsonError(503, "The registration service is not configured.");

  let fileName: string | null = null;
  try {
    const encodedFileName = request.headers.get("x-file-name");
    fileName = encodedFileName ? decodeURIComponent(encodedFileName) : null;
  } catch {
    return jsonError(400, "The document filename is invalid.");
  }

  const metadata = validateTenantApplicationUploadMetadata({
    applicationId: request.headers.get("x-tenant-application-id"),
    userId: request.headers.get("x-tenant-user-id"),
    documentType: request.headers.get("x-document-type"),
    fileName,
    contentType: request.headers.get("content-type"),
    fileSizeBytes: request.headers.get("x-file-size-bytes"),
  });
  if (!metadata) return jsonError(400, "The document upload metadata is invalid.");

  const declaredLength = request.headers.get("content-length");
  if (declaredLength && Number(declaredLength) !== metadata.fileSizeBytes) {
    return jsonError(400, "The document size does not match the upload body.");
  }
  if (!request.body) return jsonError(400, "A document file is required.");
  const apiBase = toApiV1Base(AUTH_API_BASE_URL);
  const initUrl = new URL(
    `${apiBase}/auth/tenant-applications/${encodeURIComponent(metadata.applicationId)}/documents/upload/init`,
  );
  initUrl.searchParams.set("userId", metadata.userId);

  let initResponse: Response;
  try {
    initResponse = await fetch(initUrl, {
      method: "POST",
      headers: authHeaders(token, request.headers.get("cookie")),
      body: JSON.stringify({
        userId: metadata.userId,
        documentType: metadata.documentType,
        fileName: metadata.fileName,
        contentType: metadata.contentType,
        fileSizeBytes: metadata.fileSizeBytes,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return jsonError(502, "Unable to initialize the document upload with the registration service.");
  }

  const initBody: unknown = await initResponse.json().catch(() => null);
  if (!initResponse.ok) {
    return NextResponse.json(
      isRecord(initBody) ? initBody : { detail: "Unable to initialize the document upload." },
      { status: initResponse.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const initData = isRecord(initBody) && isRecord(initBody.data) ? initBody.data : null;
  const uploadOrigin = process.env.NEXT_PUBLIC_TENANT_APPLICATION_UPLOAD_ORIGIN?.trim();
  let expectedUploadOrigin = "";
  try {
    expectedUploadOrigin = uploadOrigin ? new URL(uploadOrigin).origin : "";
  } catch {
    expectedUploadOrigin = "";
  }

  const uploadUrl = resolveAllowedTenantApplicationUploadUrl(
    initData?.uploadUrl,
    expectedUploadOrigin,
    metadata.applicationId,
    metadata.documentType,
    typeof initData?.storageKey === "string" ? initData.storageKey : "",
  );
  if (!uploadUrl || typeof initData?.storageKey !== "string" || initData.documentType !== metadata.documentType) {
    return jsonError(502, "The registration service returned invalid document upload instructions.");
  }

  let storageResponse: Response;
  let uploadedBytes = 0;
  let bodySizeMismatch = false;
  const uploadBody = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      uploadedBytes += chunk.byteLength;
      if (uploadedBytes > metadata.fileSizeBytes) {
        bodySizeMismatch = true;
        controller.error(new Error("Upload body exceeds its declared size."));
        return;
      }
      controller.enqueue(chunk);
    },
    flush(controller) {
      if (uploadedBytes !== metadata.fileSizeBytes) {
        bodySizeMismatch = true;
        controller.error(new Error("Upload body does not match its declared size."));
      }
    },
  }));
  try {
    const uploadRequest: RequestInit & { duplex: "half" } = {
      method: "PUT",
      headers: {
        "Content-Type": metadata.contentType,
        "Content-Length": String(metadata.fileSizeBytes),
      },
      body: uploadBody,
      duplex: "half",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(MAX_UPSTREAM_TIMEOUT_MS),
    };
    storageResponse = await fetch(uploadUrl, uploadRequest);
  } catch {
    if (bodySizeMismatch) return jsonError(400, "The document size does not match the upload body.");
    return jsonError(502, "Unable to upload the document to file storage.");
  }
  if (!storageResponse.ok) {
    return jsonError(502, `File storage rejected the document upload (HTTP ${storageResponse.status}).`);
  }

  const completeUrl = new URL(
    `${apiBase}/auth/tenant-applications/${encodeURIComponent(metadata.applicationId)}/documents/upload/complete`,
  );
  completeUrl.searchParams.set("userId", metadata.userId);

  let completeResponse: Response;
  try {
    completeResponse = await fetch(completeUrl, {
      method: "POST",
      headers: authHeaders(token, request.headers.get("cookie")),
      body: JSON.stringify({
        userId: metadata.userId,
        documentType: metadata.documentType,
        storageKey: initData.storageKey,
        fileName: metadata.fileName,
        contentType: metadata.contentType,
        fileSizeBytes: metadata.fileSizeBytes,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return jsonError(502, "The document was uploaded, but the registration service could not complete its record.");
  }

  const completeBody: unknown = await completeResponse.json().catch(() => null);
  if (!completeResponse.ok) {
    return NextResponse.json(
      isRecord(completeBody) ? completeBody : { detail: "Unable to complete the document upload." },
      { status: completeResponse.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!isRecord(completeBody)) return jsonError(502, "The registration service returned an invalid upload completion response.");

  return NextResponse.json(completeBody, { status: completeResponse.status, headers: { "Cache-Control": "no-store" } });
}
