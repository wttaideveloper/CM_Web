import type { DocumentMeta } from "@ihp/physician-onboarding/types";

/** Builds the authenticated Platform Admin BFF route for a provider document. */
export function documentContentUrl(documentId: string, download = false) {
  const path = `/api/platform-super-admin/physicians/documents/${encodeURIComponent(documentId)}/content`;
  return download ? `${path}?download=true` : path;
}

/** Fetches and validates preview bytes through the current Platform Admin origin. */
export async function fetchDocumentPreview(
  document: DocumentMeta,
  fetcher: typeof fetch = fetch,
): Promise<Blob> {
  const response = await fetcher(documentContentUrl(document.id), {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("Document preview request failed.");
  }

  const responseType = response.headers
    .get("content-type")
    ?.split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  const expectedType = document.content_type
    .split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  if (!responseType || responseType !== expectedType) {
    throw new Error("Document preview content type did not match.");
  }

  const blob = await response.blob();
  if (responseType === "application/pdf") {
    const signature = await blob.slice(0, 5).text();
    if (signature !== "%PDF-") {
      throw new Error("Document preview bytes were not a PDF.");
    }
  } else if (responseType.startsWith("image/") && blob.size === 0) {
    throw new Error("Document preview was empty.");
  }
  return blob;
}
