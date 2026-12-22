import { describe, expect, it } from "vitest";

import {
  MAX_TENANT_APPLICATION_UPLOAD_BYTES,
  resolveAllowedTenantApplicationUploadUrl,
  validateTenantApplicationUploadMetadata,
} from "./upload-validation";

const applicationId = "12a8e505-dc10-40f0-bc97-cbe9d4a1c702";
const userId = "adfff0b6-aec3-4bb3-b304-f2a92a707f77";
const storageKey = `tenant-applications/${applicationId}/business_registration/proof.pdf`;

describe("tenant application upload validation", () => {
  it("accepts valid upload metadata at the configured body-size limit", () => {
    expect(validateTenantApplicationUploadMetadata({
      applicationId,
      userId,
      documentType: "business_registration",
      fileName: "proof.pdf",
      contentType: "application/pdf",
      fileSizeBytes: String(MAX_TENANT_APPLICATION_UPLOAD_BYTES),
    })).toMatchObject({ applicationId, userId, documentType: "business_registration", fileName: "proof.pdf" });
  });

  it("rejects malformed identities, unsafe filenames, and oversized uploads", () => {
    expect(validateTenantApplicationUploadMetadata({
      applicationId: "../other",
      userId,
      documentType: "business_registration",
      fileName: "proof.pdf",
      contentType: "application/pdf",
      fileSizeBytes: "10",
    })).toBeNull();
    expect(validateTenantApplicationUploadMetadata({
      applicationId,
      userId,
      documentType: "business_registration",
      fileName: "proof\r\n.pdf",
      contentType: "application/pdf",
      fileSizeBytes: "10",
    })).toBeNull();
    expect(validateTenantApplicationUploadMetadata({
      applicationId,
      userId,
      documentType: "business_registration",
      fileName: "proof.pdf",
      contentType: "application/pdf",
      fileSizeBytes: String(MAX_TENANT_APPLICATION_UPLOAD_BYTES + 1),
    })).toBeNull();
  });

  it("allows only signed HTTPS URLs for the requested application and storage key", () => {
    const validUrl = `https://uploads.example.test/${storageKey}?Signature=temporary`;
    expect(resolveAllowedTenantApplicationUploadUrl(validUrl, "https://uploads.example.test", applicationId, "business_registration", storageKey)?.origin)
      .toBe("https://uploads.example.test");
    expect(resolveAllowedTenantApplicationUploadUrl(validUrl, "https://other.example.test", applicationId, "business_registration", storageKey))
      .toBeNull();
    expect(resolveAllowedTenantApplicationUploadUrl(`http://uploads.example.test/${storageKey}?Signature=temporary`, "http://uploads.example.test", applicationId, "business_registration", storageKey))
      .toBeNull();
    expect(resolveAllowedTenantApplicationUploadUrl(`https://uploads.example.test/${storageKey}?Signature=temporary`, "https://uploads.example.test", applicationId, "business_registration", `${storageKey}-other`))
      .toBeNull();
  });
});
