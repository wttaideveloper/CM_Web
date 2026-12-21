import { describe, expect, it, vi } from "vitest";
import type { DocumentMeta } from "@ihp/physician-onboarding/types";
import { documentContentUrl, fetchDocumentPreview } from "./document-preview";

const pdfDocument: DocumentMeta = {
  id: "document/1",
  kind: "license",
  name: "license.pdf",
  content_type: "application/pdf",
  size: 15,
  uploaded_at: "2026-12-20T00:00:00Z",
};

describe("provider document preview requests", () => {
  it("uses the same-origin authenticated route and validates streamed PDF bytes", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("%PDF-1.7\nbody", {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      }),
    );

    const blob = await fetchDocumentPreview(pdfDocument, fetcher);

    expect(fetcher).toHaveBeenCalledWith(documentContentUrl("document/1"), {
      credentials: "same-origin",
      cache: "no-store",
    });
    expect(blob.type).toBe("application/pdf");
    expect(await blob.slice(0, 5).text()).toBe("%PDF-");
  });

  it("rejects unsuccessful responses and non-PDF payloads", async () => {
    await expect(
      fetchDocumentPreview(
        pdfDocument,
        vi.fn<typeof fetch>().mockResolvedValue(
          new Response('{"detail":"Unavailable"}', { status: 503 }),
        ),
      ),
    ).rejects.toThrow("Document preview request failed.");

    await expect(
      fetchDocumentPreview(
        pdfDocument,
        vi.fn<typeof fetch>().mockResolvedValue(
          new Response('{"detail":"Unavailable"}', {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        ),
      ),
    ).rejects.toThrow("Document preview content type did not match.");
  });
});
