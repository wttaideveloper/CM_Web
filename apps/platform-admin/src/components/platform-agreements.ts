export type PlatformAgreementStatus = "draft" | "issued" | "signed" | "withdrawn" | "expired" | string;

/** Payment agreement record returned by the Commerce agreements API. */
export interface PlatformPaymentAgreement extends Record<string, unknown> {
  id: string;
  tenant_id?: string | null;
  title?: string | null;
  terms?: string | null;
  commission_terms?: string | null;
  settlement_terms?: string | null;
  status?: PlatformAgreementStatus | null;
  version?: number;
  supersedes_id?: string | null;
  content_hash?: string | null;
  pdf_hash?: string | null;
  issued_by?: string | null;
  signer_name?: string | null;
  signed_by?: string | null;
  signed_at?: string | null;
  issued_at?: string | null;
  withdrawn_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

/** Draft payload for creating or editing a payment agreement. */
export interface PaymentAgreementDraft {
  tenantId: string;
  title: string;
  terms: string;
  commissionTerms: string;
  settlementTerms: string;
  supersedesId: string;
}

/** Validation result for an agreement draft. */
export type AgreementDraftValidation = { value: { tenant_id: string; title: string; terms: string; commission_terms: string; settlement_terms: string; supersedes_id?: string } } | { error: string };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toAgreement(value: unknown): PlatformPaymentAgreement | null {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id.trim()) return null;
  for (const key of ["tenant_id", "title", "terms", "commission_terms", "settlement_terms", "status", "supersedes_id", "content_hash", "pdf_hash", "issued_by", "signer_name", "signed_by", "signed_at", "issued_at", "updated_at"]) {
    if (value[key] !== undefined && value[key] !== null && typeof value[key] !== "string") return null;
  }
  if (value.version !== undefined && typeof value.version !== "number") return null;
  return value as PlatformPaymentAgreement;
}

/** Normalizes unknown agreement list/detail payloads into a safe array. */
export function normalizeAgreementItems(value: unknown): PlatformPaymentAgreement[] {
  const source = Array.isArray(value) ? value : isRecord(value) && Array.isArray(value.items) ? value.items : null;
  if (!source) throw new Error("Agreement list response is invalid.");
  return source.map((item) => {
    const agreement = toAgreement(item);
    if (!agreement) throw new Error("Agreement list contains a record without an ID.");
    return agreement;
  });
}

/** Validates a create/edit agreement draft before mutation. */
export function validateAgreementDraft(draft: PaymentAgreementDraft, requireTenant: boolean): AgreementDraftValidation {
  const tenantId = draft.tenantId.trim();
  const title = draft.title.trim();
  const terms = draft.terms;
  const commissionTerms = draft.commissionTerms;
  const settlementTerms = draft.settlementTerms;
  const supersedesId = draft.supersedesId.trim();
  if (requireTenant && !UUID_PATTERN.test(tenantId)) return { error: "Select a valid enterprise." };
  if (!title) return { error: "Title is required." };
  if (title.length > 200) return { error: "Title must be 200 characters or fewer." };
  if (!terms.trim()) return { error: "Terms are required." };
  if (terms.length > 50_000) return { error: "Terms must be 50,000 characters or fewer." };
  if (!commissionTerms.trim()) return { error: "Commission terms are required." };
  if (commissionTerms.length > 10_000) return { error: "Commission terms must be 10,000 characters or fewer." };
  if (!settlementTerms.trim()) return { error: "Settlement terms are required." };
  if (settlementTerms.length > 10_000) return { error: "Settlement terms must be 10,000 characters or fewer." };
  if (supersedesId && !UUID_PATTERN.test(supersedesId)) return { error: "Select a valid agreement to supersede." };
  const value: Extract<AgreementDraftValidation, { value: unknown }>["value"] = {
    tenant_id: tenantId,
    title,
    terms,
    commission_terms: commissionTerms,
    settlement_terms: settlementTerms,
  };
  if (supersedesId) value.supersedes_id = supersedesId;
  return { value };
}

/** Formats an agreement status for display. */
export function formatAgreementStatus(value: string | null | undefined): string {
  const normalized = (value ?? "").trim();
  if (!normalized) return "Unknown";
  return normalized.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
