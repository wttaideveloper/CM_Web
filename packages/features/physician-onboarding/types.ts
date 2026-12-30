export type ApplicationStatus =
  | "draft"
  | "submitted"
  | "changes_requested"
  | "approved"
  | "rejected"
  | "suspended";

/** Provisioning state of an approved provider's Enterprise Admin access. */
export type ProviderPortalAccess =
  | "not_set_up"
  | "pending"
  | "invited"
  | "active"
  | "failed";

export type BuiltInDocumentKind =
  | "license"
  | "identity"
  | "personal_id"
  | "certificate";
export type DocumentKind = BuiltInDocumentKind | "custom";
export type FreeConsultationCount = 0 | 1 | 2;
export type DecisionAction =
  | "approve"
  | "request_changes"
  | "reject"
  | "suspend"
  | "reinstate";

export const ID_TYPE_CODE_REGEX = /^[a-z][a-z0-9_]{1,39}$/;
/** Accepted machine-readable keys for country-specific applicant fields. */
export const EXTRA_FIELD_KEY_REGEX = /^[a-z][a-z0-9_]{0,39}$/;
export const ISO2_REGEX = /^[A-Z]{2}$/;

export interface FieldError {
  field: string;
  message: string;
  code?: string;
  field_id?: string | null;
}

export interface PhysicianApiError {
  code: string;
  message: string;
  errors?: FieldError[];
  expected_version_id?: string | null;
}

export interface ProfessionConfig {
  code: string;
  label: string;
  requires_credentials: boolean;
  active: boolean;
}

export interface ProfessionUpdateInput {
  label: string;
  requires_credentials: boolean;
  active: boolean;
}

/** Backend uses extra="forbid"; only these fields are accepted for extra country fields. */
export interface CountryExtraField {
  key: string;
  label: string;
  required: boolean;
}

export interface PersonalIdTypeRule {
  code: string;
  label: string;
  pattern?: string | null;
  example?: string | null;
  requires_expiry: boolean;
  document_required: boolean;
}

export interface CountryRule {
  country: string;
  country_name: string;
  authority_label: string;
  number_label: string;
  number_pattern?: string | null;
  requires_expiry: boolean;
  requires_license_document: boolean;
  requires_identity_document: boolean;
  extra_fields: CountryExtraField[];
  requires_personal_id: boolean;
  id_types: PersonalIdTypeRule[];
  active: boolean;
}

export type CountryRuleInput = Omit<CountryRule, "country">;

export interface CountryIdTypesResponse {
  country: string;
  required: boolean;
  normalisation?: string | null;
  id_types: PersonalIdTypeRule[];
}

export interface ConsultationPolicy {
  free_consultations: FreeConsultationCount;
}

export interface DocumentMeta {
  id: string;
  kind: DocumentKind;
  name: string;
  content_type: string;
  size: number;
  uploaded_at: string;
}

export interface DocumentLinkResponse {
  url: string;
  expires_at: string;
}

export interface DocumentAccessLogEntry {
  actor_id: string;
  actor_role: string;
  action: "view" | "download" | string;
  ip_address?: string | null;
  created_at: string;
}

export interface ApplicationHistoryEntry {
  action: string;
  from_status?: ApplicationStatus | null;
  to_status?: ApplicationStatus | null;
  actor_id?: string | null;
  actor_role: string;
  note?: string | null;
  created_at: string;
}

export type ProviderAuditSource =
  | "application"
  | "document"
  | "payment"
  | "notification";

export interface ProviderAuditEntry {
  at: string;
  source: ProviderAuditSource;
  action: string;
  actor_id?: string | null;
  actor_role?: string | null;
  reason?: string | null;
  details: Record<string, unknown>;
}

export interface ProviderAuditPage {
  application_id: string;
  items: ProviderAuditEntry[];
  total: number;
  page: number;
  page_size: number;
}

export interface ApplicationListItem {
  id: string;
  user_id: string;
  status: ApplicationStatus;
  profession?: string | null;
  country?: string | null;
  full_name?: string | null;
  email?: string | null;
  specialty?: string | null;
  registration_number?: string | null;
  enterprise_id?: string | null;
  portal_access?: ProviderPortalAccess | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
}

export interface PhysicianApplication {
  id: string;
  enterprise_id?: string | null;
  portal_access?: ProviderPortalAccess | null;
  portal_access_error?: string | null;
  form_configuration_id?: string | null;
  form_configuration_version_id?: string | null;
  custom_values?: CustomValue[] | null;
  domain?: string | null;
  pillar?: string | null;
  status: ApplicationStatus;
  can_edit: boolean;
  can_submit: boolean;
  missing: FieldError[];
  review_note?: string | null;
  profession?: string | null;
  country?: string | null;
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  specialty?: string | null;
  qualification?: string | null;
  years_experience?: number | null;
  bio?: string | null;
  linkedin_url?: string | null;
  registration_authority?: string | null;
  registration_number?: string | null;
  registration_issued_on?: string | null;
  registration_expires_on?: string | null;
  extra?: Record<string, unknown> | null;
  certification_name?: string | null;
  issuing_organization?: string | null;
  certification_issued_on?: string | null;
  certification_expires_on?: string | null;
  personal_id_type?: string | null;
  personal_id_number_masked?: string | null;
  personal_id_expires_on?: string | null;
  license_document_id?: string | null;
  identity_document_id?: string | null;
  personal_id_document_id?: string | null;
  certificate_document_id?: string | null;
  documents: DocumentMeta[];
  identity_verified?: boolean;
  credentials_verified?: boolean;
  history: ApplicationHistoryEntry[];
  created_at: string;
  updated_at: string;
}

export interface PhysicianApplicationDraftInput {
  profession?: string;
  country?: string;
  full_name?: string;
  email?: string;
  phone?: string;
  specialty?: string;
  domain?: string;
  pillar?: string;
  qualification?: string;
  years_experience?: number;
  bio?: string;
  linkedin_url?: string;
  registration_authority?: string | null;
  registration_number?: string | null;
  registration_issued_on?: string | null;
  registration_expires_on?: string | null;
  extra?: Record<string, unknown> | null;
  certification_name?: string | null;
  issuing_organization?: string | null;
  certification_issued_on?: string | null;
  certification_expires_on?: string | null;
  personal_id_type?: string | null;
  personal_id_number?: string;
  personal_id_expires_on?: string | null;
  license_document_id?: string | null;
  identity_document_id?: string | null;
  personal_id_document_id?: string | null;
  certificate_document_id?: string | null;
  form_configuration_version_id?: string | null;
  custom_values?: CustomValue[];
}

export type CustomValueScalar = string | number | boolean | null;
export type CustomValuePayload = CustomValueScalar | string[];

export interface CustomValue {
  field_id?: string | null;
  stable_key: string;
  value: CustomValuePayload;
}

export type FormFieldRenderer =
  | "text"
  | "rich_text"
  | "textarea"
  | "dropdown"
  | "select"
  | "radio"
  | "checkbox"
  | "multiselect"
  | "number"
  | "date"
  | "time"
  | "url"
  | "image"
  | "media_upload"
  | "file"
  | "file_upload"
  | "video"
  | "tags";

export type FormFieldSource = "core" | "custom";

export interface FormFieldOption {
  value: string;
  label: string;
  position?: number;
}

export interface FormFieldValidation {
  required?: boolean;
  pattern?: string | null;
  min?: number | null;
  max?: number | null;
  min_length?: number | null;
  max_length?: number | null;
}

export interface FormFieldVisibility {
  field_key: string;
  operator: "equals" | "not_equals" | "in" | "not_in";
  value: string | string[] | boolean | number | null;
}

export interface FormFieldUploadSettings {
  allowed_mime_types?: string[] | null;
  allowed_extensions?: string[] | null;
  max_file_size_mb?: number | null;
  max_files?: number | null;
  max?: number | null;
  min?: number | null;
}

export interface FormFieldFrontendSettings {
  visibility?: FormFieldVisibility | null;
  upload?: FormFieldUploadSettings | null;
  content_visibility?: "draft" | "published" | "hidden" | string | null;
  tooltip?: string | null;
  step?: number | null;
}

export interface FormFieldCompositeConfig {
  frontend_settings?: FormFieldFrontendSettings | null;
  [key: string]: unknown;
}

export interface FormConfigurationField {
  id: string;
  stable_key: string;
  source: FormFieldSource;
  core_key?: string | null;
  renderer: FormFieldRenderer;
  label?: string | null;
  help_text?: string | null;
  placeholder?: string | null;
  required?: boolean;
  admin_only?: boolean;
  disabled?: boolean;
  read_only?: boolean;
  position?: number;
  options?: FormFieldOption[] | null;
  validation?: FormFieldValidation | null;
  composite_config?: FormFieldCompositeConfig | null;
  system_required?: boolean;
  system_added?: boolean;
  platform_required?: boolean;
}

export interface FormConfigurationSection {
  stable_key: string;
  label: string;
  position?: number;
  fields: FormConfigurationField[];
}

export interface FormConfigurationVersion {
  form_configuration_id?: string | null;
  configuration_id?: string | null;
  form_configuration_version_id?: string | null;
  version_id?: string | null;
  version: number;
  name?: string | null;
  source?: "published" | "default";
  sections: FormConfigurationSection[];
  platform_required?: string[] | null;
}

export interface ApplicationsQueueQuery {
  status?: ApplicationStatus | "";
  portal_access?: ProviderPortalAccess | "";
  country?: string;
  profession?: string;
  q?: string;
  page?: number;
  page_size?: number;
}

export interface PaginatedApplicationsResponse {
  items: ApplicationListItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface VerifyApplicationInput {
  identity_verified: boolean;
  credentials_verified: boolean;
  note?: string;
}

/** Purpose values accepted by the applicant-consent endpoints. */
export type ConsentPurpose =
  | "ai_document_review"
  | "credential_verification"
  | "online_verification";

/** Supported optional verification purposes. */
export const CONSENT_PURPOSES: readonly ConsentPurpose[] = [
  "ai_document_review",
  "credential_verification",
  "online_verification",
] as const;

/** Server-provided description of a verification purpose. */
export interface ConsentPurposeInfo {
  code: ConsentPurpose;
  label: string;
  description: string;
}

/** Consent notice and version shown to an applicant before opting in. */
export interface ConsentNoticeResponse {
  version: string;
  purposes: ConsentPurposeInfo[];
}

/** Current and historical consent state for one verification purpose. */
export interface ApplicantConsent {
  purpose: ConsentPurpose;
  granted: boolean;
  granted_at: string | null;
  revoked_at: string | null;
  notice_version: string | null;
}

/** Policy for when an applicant verification fee must be cleared. */
export type FeeCollectBefore = "submit" | "approval";

/** Possible states of an application's verification fee. */
export type VerificationFeeState =
  | "not_required"
  | "unpaid"
  | "paid"
  | "waived"
  | "refunded";

/** Platform-wide settings for the optional applicant verification fee. */
export interface VerificationFeeSettings {
  enabled: boolean;
  amount: number;
  currency: string | null;
  prices_include_tax: boolean;
  collect_before: FeeCollectBefore;
  waived_countries: string[];
  waived_professions: string[];
  description: string;
}

/** Checkout information returned by the backend for an unpaid fee. */
export interface VerificationFeeCheckoutPayload {
  purchase_type: "provider_verification";
  purchase_id: string;
  currency: string;
}

/** Applicant-visible verification fee state and available actions. */
export interface ApplicantVerificationFee {
  enabled: boolean;
  required: boolean;
  state: VerificationFeeState;
  amount: number | string;
  currency: string | null;
  prices_include_tax: boolean;
  collect_before: FeeCollectBefore;
  description: string;
  can_pay: boolean;
  checkout: VerificationFeeCheckoutPayload | null;
  payment_id: string | null;
  paid_at: string | null;
  waived_reason: string | null;
}

/** Categories of advisory checks recorded for an application. */
export type VerificationCheckKind = "document_ai" | "credential" | "online";

/** Outcomes accepted when recording a manual credential check. */
export type CredentialCheckStatus =
  | "pending"
  | "verified"
  | "not_verified"
  | "inconclusive";

/** Reviewer-supplied result for a third-party credential check. */
export interface CredentialCheckInput {
  status: CredentialCheckStatus;
  reference_id?: string;
  source?: string;
  note?: string;
}

/** Persisted advisory verification result. */
export interface VerificationCheckRecord {
  id: string;
  kind: VerificationCheckKind;
  status: string;
  provider: string | null;
  reference_id: string | null;
  confidence: number | string | null;
  result: Record<string, unknown> | unknown;
  error: string | null;
  requested_by: string | null;
  created_at: string;
  completed_at: string | null;
}

/** Combined advisory checks, consents, and fee for a reviewed application. */
export interface ApplicationVerificationSummary {
  application_id: string;
  advisory: true;
  ai_enabled: boolean;
  credential_provider: string;
  document_ai: VerificationCheckRecord | null;
  credential: VerificationCheckRecord | null;
  online: VerificationCheckRecord | null;
  consents: ApplicantConsent[];
  fee: ApplicantVerificationFee | null;
  history: VerificationCheckRecord[];
}
