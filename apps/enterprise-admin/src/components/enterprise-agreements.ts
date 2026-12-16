export type EnterpriseAgreementStatus = "draft" | "issued" | "signed" | "withdrawn" | "expired" | string;

/** Payment agreement record visible to an Enterprise Admin. */
export interface EnterprisePaymentAgreement extends Record<string, unknown> {
  id: string;
  title?: string | null;
  terms?: string | null;
  commission_terms?: string | null;
  settlement_terms?: string | null;
  status?: EnterpriseAgreementStatus | null;
  version?: number;
  supersedes_id?: string | null;
  content_hash?: string | null;
  pdf_hash?: string | null;
  signer_name?: string | null;
  signed_by?: string | null;
  signed_at?: string | null;
  issued_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toAgreement(value: unknown): EnterprisePaymentAgreement | null {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id.trim()) return null;
  for (const key of ["title", "terms", "commission_terms", "settlement_terms", "status", "supersedes_id", "content_hash", "pdf_hash", "signer_name", "signed_by", "signed_at", "issued_at", "created_at", "updated_at"]) {
    if (value[key] !== undefined && value[key] !== null && typeof value[key] !== "string") return null;
  }
  if (value.version !== undefined && typeof value.version !== "number") return null;
  return value as EnterprisePaymentAgreement;
}

/** Normalizes unknown agreement list/detail payloads into a safe array. */
export function normalizeEnterpriseAgreementItems(value: unknown): EnterprisePaymentAgreement[] {
  const source = Array.isArray(value) ? value : isRecord(value) && Array.isArray(value.items) ? value.items : null;
  if (!source) throw new Error("Agreement list response is invalid.");
  return source.map((item) => {
    const agreement = toAgreement(item);
    if (!agreement) throw new Error("Agreement list contains a record without an ID.");
    return agreement;
  });
}

/** Validates Enterprise Admin sign input for a payment agreement. */
export function validateAgreementSignInput(input: { contentHash: string; signerName: string; acceptTerms: boolean }): { value: { content_hash: string; signer_name: string; accept_terms: true } } | { error: string } {
  const contentHash = input.contentHash.trim().toLowerCase();
  const signerName = input.signerName.trim();
  if (!/^[a-f0-9]{64}$/.test(contentHash)) return { error: "Content hash must be 64 hexadecimal characters." };
  if (signerName.length < 2 || signerName.length > 200) return { error: "Signer name must be between 2 and 200 characters." };
  if (input.acceptTerms !== true) return { error: "You must accept the terms before signing." };
  return { value: { content_hash: contentHash, signer_name: signerName, accept_terms: true } };
}

/** Formats agreement status for display. */
export function formatEnterpriseAgreementStatus(value: string | null | undefined): string {
  const normalized = (value ?? "").trim();
  if (!normalized) return "Unknown";
  return normalized.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
