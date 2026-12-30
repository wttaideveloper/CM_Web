import type {
  ApplicationStatus,
  ApplicationsQueueQuery,
  ApplicantConsent,
  ApplicantVerificationFee,
  ApplicationVerificationSummary,
  ConsultationPolicy,
  ConsentNoticeResponse,
  ConsentPurpose,
  CountryIdTypesResponse,
  CountryRule,
  CountryRuleInput,
  CredentialCheckInput,
  DocumentAccessLogEntry,
  DocumentKind,
  FormConfigurationVersion,
  DocumentLinkResponse,
  DocumentMeta,
  FieldError,
  PaginatedApplicationsResponse,
  PhysicianApiError,
  PhysicianApplication,
  PhysicianApplicationDraftInput,
  ProfessionConfig,
  ProfessionUpdateInput,
  ProviderAuditPage,
  ProviderAuditSource,
  VerifyApplicationInput,
  VerificationCheckRecord,
  VerificationFeeSettings,
  VerificationFeeState,
} from "./types";

export const physicianQueryKeys = {
  professions: (includeInactive: boolean) =>
    ["physician-professions", { includeInactive }] as const,
  countries: (includeInactive: boolean) =>
    ["physician-countries", { includeInactive }] as const,
  idTypes: (iso2?: string) =>
    ["physician-id-types", iso2?.toUpperCase() ?? ""] as const,
  consultationPolicy: ["physician-consultation-policy"] as const,
  myApplication: ["physician-my-application"] as const,
  applications: (query: ApplicationsQueueQuery) =>
    ["physician-applications", query] as const,
  applicationDetail: (id: string) =>
    ["physician-application", id] as const,
  applicationAudit: (id: string, page: number, pageSize: number, source?: ProviderAuditSource) =>
    ["physician-application-audit", id, { page, pageSize, source }] as const,
  documentAccessLog: (documentId: string) =>
    ["physician-document-access-log", documentId] as const,
  consentNotice: ["physician-consent-notice"] as const,
  myConsents: ["physician-my-consents"] as const,
  myVerificationFee: ["physician-my-verification-fee"] as const,
  verificationFeeSettings: ["physician-verification-fee-settings"] as const,
  applicationVerification: (id: string) =>
    ["physician-application-verification", id] as const,
};

export class PhysicianServiceError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors?: FieldError[];
  readonly expectedVersionId?: string | null;

  constructor(status: number, payload: PhysicianApiError) {
    super(payload.message || payload.code || "Request failed");
    this.name = "PhysicianServiceError";
    this.status = status;
    this.code = payload.code || "UNKNOWN_ERROR";
    this.errors = payload.errors;
    this.expectedVersionId = payload.expected_version_id ?? null;
  }
}

export function sanitizeDraftPayload(
  payload: PhysicianApplicationDraftInput,
): PhysicianApplicationDraftInput {
  const cleaned: PhysicianApplicationDraftInput = {
    ...payload,
    country: payload.country ? payload.country.toUpperCase() : undefined,
  };
  if (Array.isArray(cleaned.custom_values)) {
    cleaned.custom_values = cleaned.custom_values.filter(
      (item) =>
        typeof item.stable_key === "string" &&
        item.stable_key.trim() !== "",
    );
  } else {
    delete cleaned.custom_values;
  }
  const legacyPublicDocumentFields = cleaned as PhysicianApplicationDraftInput & {
    license_document_url?: string;
    identity_document_url?: string;
  };
  delete legacyPublicDocumentFields.license_document_url;
  delete legacyPublicDocumentFields.identity_document_url;
  const optionalDateFields = [
    "registration_issued_on",
    "registration_expires_on",
    "certification_issued_on",
    "certification_expires_on",
    "personal_id_expires_on",
  ] as const;
  for (const field of optionalDateFields) {
    if (typeof cleaned[field] === "string" && !cleaned[field]?.trim()) {
      delete cleaned[field];
    }
  }
  if (!cleaned.personal_id_number?.trim()) {
    delete cleaned.personal_id_number;
  } else {
    cleaned.personal_id_number = cleaned.personal_id_number.trim();
  }
  return cleaned;
}

export function sanitizeCountryPayload(
  payload: CountryRuleInput,
): CountryRuleInput {
  return {
    ...payload,
    extra_fields: payload.extra_fields.map(({ key, label, required }) => ({
      key: key.trim(),
      label: label.trim(),
      required: Boolean(required),
    })),
    id_types: payload.id_types.map((idType) => ({
      ...idType,
      code: idType.code.trim().toLowerCase(),
      label: idType.label.trim(),
    })),
  };
}

/** Normalizes fee settings before sending them to the backend. */
export function sanitizeVerificationFeeSettings(
  payload: VerificationFeeSettings,
): VerificationFeeSettings {
  const trimmedCurrency = payload.currency?.trim().toUpperCase() || null;
  return {
    enabled: Boolean(payload.enabled),
    amount: Number.isFinite(Number(payload.amount))
      ? Math.max(0, Number(payload.amount))
      : 0,
    currency: trimmedCurrency,
    prices_include_tax: Boolean(payload.prices_include_tax),
    collect_before:
      payload.collect_before === "approval" ? "approval" : "submit",
    waived_countries: Array.from(
      new Set(
        payload.waived_countries
          .map((code) => code.trim().toUpperCase())
          .filter(Boolean),
      ),
    ),
    waived_professions: Array.from(
      new Set(
        payload.waived_professions
          .map((code) => code.trim().toLowerCase())
          .filter(Boolean),
      ),
    ),
    description: payload.description.trim(),
  };
}

/** Trims optional reviewer notes and omits blank credential-check fields. */
export function sanitizeCredentialCheckInput(
  payload: CredentialCheckInput,
): CredentialCheckInput {
  return {
    status: payload.status,
    ...(payload.reference_id?.trim()
      ? { reference_id: payload.reference_id.trim() }
      : {}),
    ...(payload.source?.trim() ? { source: payload.source.trim() } : {}),
    ...(payload.note?.trim() ? { note: payload.note.trim() } : {}),
  };
}

/** Maps a backend verification-fee state to a supported StatusPill status. */
export function feeStateToPillStatus(state: VerificationFeeState): string {
  switch (state) {
    case "paid":
      return "paid";
    case "refunded":
      return "refunded";
    case "unpaid":
      return "pending";
    case "waived":
      return "completed";
    case "not_required":
    default:
      return "inactive";
  }
}

/** Maps advisory check outcomes to supported StatusPill statuses. */
export function checkStatusToPillStatus(status: string): string {
  switch (status) {
    case "verified":
    case "completed":
      return "completed";
    case "not_verified":
    case "failed":
      return "failed";
    case "pending":
    case "inconclusive":
    case "unavailable":
    default:
      return "pending";
  }
}

/** Maps machine provider-application statuses to queue-facing labels. */
export function getPhysicianQueueStatusLabelKey(
  status: ApplicationStatus,
): string {
  switch (status) {
    case "submitted":
      return "queue.waiting";
    case "changes_requested":
      return "queue.sentBack";
    default:
      return `status.${status}`;
  }
}

export function resolveSignedDocumentUrl(
  rawUrl: string,
  basePath: string,
  backendBaseUrl?: string,
): string {
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const trimmedBackend = backendBaseUrl?.replace(/\/$/, "");
  if (trimmedBackend) {
    return `${trimmedBackend}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
  }
  return rawUrl.replace(/^\/api\/v1\/physicians/, basePath);
}

export function createPhysicianOnboardingService(
  basePath: string,
  options: { fetcher?: typeof fetch; backendBaseUrl?: string } = {},
) {
  const fetcher = options.fetcher ?? fetch;

  async function request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const isFormData = init.body instanceof FormData;
    const response = await fetcher(`${basePath}${path}`, {
      credentials: "same-origin",
      ...init,
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...init.headers,
      },
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as
        | (PhysicianApiError & { detail?: unknown })
        | null;
      const detail = body?.detail;
      const payload: PhysicianApiError =
        typeof detail === "string" && detail.trim()
          ? { code: body?.code ?? "HTTP_ERROR", message: detail.trim() }
          : Array.isArray(detail) && detail.length > 0
            ? {
                code: "VALIDATION_ERROR",
                message: detail
                  .map((item) =>
                    typeof item === "object" &&
                    item !== null &&
                    "msg" in item &&
                    typeof item.msg === "string"
                      ? item.msg
                      : String(item),
                  )
                  .join(" · "),
              }
            : typeof detail === "object" && detail !== null
              ? (detail as PhysicianApiError)
              : body && (body.code || body.message)
                ? body
                : {
                    code: "HTTP_ERROR",
                    message: response.statusText || "Request failed",
                  };
      throw new PhysicianServiceError(response.status, payload);
    }

    return response.json() as Promise<T>;
  }

  return {
    getProfessions(includeInactive = false) {
      return request<ProfessionConfig[]>(
        `/professions${includeInactive ? "?include_inactive=true" : ""}`,
      );
    },
    updateProfession(code: string, payload: ProfessionUpdateInput) {
      return request<ProfessionConfig>(
        `/professions/${encodeURIComponent(code)}`,
        { method: "PUT", body: JSON.stringify(payload) },
      );
    },
    getCountries(includeInactive = false) {
      return request<CountryRule[]>(
        `/countries${includeInactive ? "?include_inactive=true" : ""}`,
      );
    },
    upsertCountry(iso2: string, payload: CountryRuleInput) {
      return request<CountryRule>(
        `/countries/${encodeURIComponent(iso2.toUpperCase())}`,
        {
          method: "PUT",
          body: JSON.stringify(sanitizeCountryPayload(payload)),
        },
      );
    },
    getCountryIdTypes(iso2: string) {
      return request<CountryIdTypesResponse>(
        `/id-types?country=${encodeURIComponent(iso2.toUpperCase())}`,
      );
    },
    getConsultationPolicy() {
      return request<ConsultationPolicy>("/consultation-policy");
    },
    updateConsultationPolicy(payload: ConsultationPolicy) {
      return request<ConsultationPolicy>("/consultation-policy", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    getMyApplication() {
      return request<PhysicianApplication>("/applications/me");
    },
    getActiveFormConfiguration(params: {
      profession?: string;
      country?: string;
      specialty?: string;
      domain?: string;
      pillar?: string;
    }, options: { signal?: AbortSignal } = {}) {
      const search = new URLSearchParams();
      for (const key of [
        "profession",
        "country",
        "specialty",
        "domain",
        "pillar",
      ] as const) {
        const value = params[key]?.trim();
        if (value) search.set(key, value);
      }
      const query = search.toString();
      return request<FormConfigurationVersion>(
        `/form-configuration/active${query ? `?${query}` : ""}`,
        { signal: options.signal },
      );
    },
    getApplicationFormConfiguration(
      applicationId: string,
      options: { signal?: AbortSignal } = {},
    ) {
      return request<FormConfigurationVersion>(
        `/applications/${encodeURIComponent(applicationId)}/form-configuration`,
        { signal: options.signal },
      );
    },
    saveMyDraft(payload: PhysicianApplicationDraftInput) {
      return request<PhysicianApplication>("/applications/me", {
        method: "PUT",
        body: JSON.stringify(sanitizeDraftPayload(payload)),
      });
    },
    submitMyApplication() {
      return request<PhysicianApplication>("/applications/me/submit", {
        method: "POST",
      });
    },
    uploadDocument(
      file: File,
      kind: DocumentKind,
      custom?: {
        formConfigurationVersionId: string;
        fieldId: string;
      },
    ) {
      const form = new FormData();
      form.append("file", file);
      form.append("kind", kind);
      if (kind === "custom" && custom) {
        form.append(
          "form_configuration_version_id",
          custom.formConfigurationVersionId,
        );
        form.append("field_id", custom.fieldId);
      }
      return request<DocumentMeta>("/documents", {
        method: "POST",
        body: form,
      });
    },
    async getDocumentLink(documentId: string, download = false) {
      const data = await request<DocumentLinkResponse>(
        `/documents/${encodeURIComponent(documentId)}/link?download=${download}`,
      );
      return {
        ...data,
        fullUrl: resolveSignedDocumentUrl(
          data.url,
          basePath,
          options.backendBaseUrl,
        ),
      };
    },
    getDocumentAccessLog(documentId: string) {
      return request<DocumentAccessLogEntry[]>(
        `/documents/${encodeURIComponent(documentId)}/access-log`,
      );
    },
    listApplications(query: ApplicationsQueueQuery = {}) {
      const params = new URLSearchParams();
      Object.entries(query).forEach(([key, value]) => {
        if (value !== undefined && value !== "") {
          params.set(key, String(value));
        }
      });
      const queryString = params.toString();
      return request<PaginatedApplicationsResponse>(
        `/applications${queryString ? `?${queryString}` : ""}`,
      );
    },
    getApplicationById(id: string) {
      return request<PhysicianApplication>(
        `/applications/${encodeURIComponent(id)}`,
      );
    },
    getApplicationAudit(
      id: string,
      page = 1,
      pageSize = 50,
      source?: ProviderAuditSource,
    ) {
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
      });
      if (source) params.set("source", source);
      return request<ProviderAuditPage>(
        `/applications/${encodeURIComponent(id)}/audit?${params.toString()}`,
      );
    },
    verifyApplication(id: string, payload: VerifyApplicationInput) {
      return request<PhysicianApplication>(
        `/applications/${encodeURIComponent(id)}/verify`,
        { method: "POST", body: JSON.stringify(payload) },
      );
    },
    approveApplication(id: string, note?: string) {
      return request<PhysicianApplication>(
        `/applications/${encodeURIComponent(id)}/approve`,
        {
          method: "POST",
          body: JSON.stringify(note?.trim() ? { note: note.trim() } : {}),
        },
      );
    },
    requestChanges(id: string, reason: string, notificationReason?: string) {
      return request<PhysicianApplication>(
        `/applications/${encodeURIComponent(id)}/request-changes`,
        {
          method: "POST",
          body: JSON.stringify({
            reason: reason.trim(),
            ...(notificationReason?.trim()
              ? { notification_reason: notificationReason.trim() }
              : {}),
          }),
        },
      );
    },
    rejectApplication(id: string, reason: string, notificationReason?: string) {
      return request<PhysicianApplication>(
        `/applications/${encodeURIComponent(id)}/reject`,
        {
          method: "POST",
          body: JSON.stringify({
            reason: reason.trim(),
            ...(notificationReason?.trim()
              ? { notification_reason: notificationReason.trim() }
              : {}),
          }),
        },
      );
    },
    suspendProvider(id: string, reason: string, notificationReason?: string) {
      return request<PhysicianApplication>(
        `/applications/${encodeURIComponent(id)}/suspend`,
        {
          method: "POST",
          body: JSON.stringify({
            reason: reason.trim(),
            ...(notificationReason?.trim()
              ? { notification_reason: notificationReason.trim() }
              : {}),
          }),
        },
      );
    },
    reinstateProvider(id: string, note?: string) {
      return request<PhysicianApplication>(
        `/applications/${encodeURIComponent(id)}/reinstate`,
        {
          method: "POST",
          body: JSON.stringify(note?.trim() ? { note: note.trim() } : {}),
        },
      );
    },
    retryPortalAccess(id: string) {
      return request<PhysicianApplication>(
        `/applications/${encodeURIComponent(id)}/portal-access`,
        { method: "POST" },
      );
    },
    linkPortalAccess(id: string, identityTenantId: string) {
      return request<PhysicianApplication>(
        `/applications/${encodeURIComponent(id)}/portal-access/link`,
        {
          method: "POST",
          body: JSON.stringify({ identity_tenant_id: identityTenantId }),
        },
      );
    },
    getConsentNotice() {
      return request<ConsentNoticeResponse>("/consent-notice");
    },
    getMyConsents() {
      return request<ApplicantConsent[]>("/applications/me/consents");
    },
    grantMyConsents(purposes: ConsentPurpose[]) {
      return request<ApplicantConsent[]>("/applications/me/consents", {
        method: "POST",
        body: JSON.stringify({ purposes }),
      });
    },
    revokeMyConsent(purpose: ConsentPurpose) {
      return request<ApplicantConsent[]>(
        `/applications/me/consents/${encodeURIComponent(purpose)}`,
        { method: "DELETE" },
      );
    },
    getVerificationFeeSettings() {
      return request<VerificationFeeSettings>("/verification-fee");
    },
    updateVerificationFeeSettings(payload: VerificationFeeSettings) {
      return request<VerificationFeeSettings>("/verification-fee", {
        method: "PUT",
        body: JSON.stringify(sanitizeVerificationFeeSettings(payload)),
      });
    },
    getMyVerificationFee() {
      return request<ApplicantVerificationFee>(
        "/applications/me/verification-fee",
      );
    },
    waiveVerificationFee(applicationId: string, reason: string) {
      return request<ApplicantVerificationFee>(
        `/applications/${encodeURIComponent(applicationId)}/verification-fee/waive`,
        { method: "POST", body: JSON.stringify({ reason: reason.trim() }) },
      );
    },
    getApplicationVerification(applicationId: string) {
      return request<ApplicationVerificationSummary>(
        `/applications/${encodeURIComponent(applicationId)}/verification`,
      );
    },
    runAiCheck(applicationId: string) {
      return request<VerificationCheckRecord>(
        `/applications/${encodeURIComponent(applicationId)}/ai-check`,
        { method: "POST" },
      );
    },
    runOnlineCheck(applicationId: string) {
      return request<VerificationCheckRecord>(
        `/applications/${encodeURIComponent(applicationId)}/online-check`,
        { method: "POST" },
      );
    },
    recordCredentialCheck(
      applicationId: string,
      payload: CredentialCheckInput,
    ) {
      return request<VerificationCheckRecord>(
        `/applications/${encodeURIComponent(applicationId)}/credential-check`,
        {
          method: "POST",
          body: JSON.stringify(sanitizeCredentialCheckInput(payload)),
        },
      );
    },
  };
}

export const platformAdminPhysicianService =
  createPhysicianOnboardingService(
    "/api/platform-super-admin/physicians",
    { backendBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL },
  );

export const applicantPhysicianService =
  createPhysicianOnboardingService("/api/physicians", {
    backendBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL,
  });
