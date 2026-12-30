import type {
  CoreFieldMetadata,
  CreateOnboardingFormPayload,
  FieldTypeMetadata,
  FormAssignment,
  FormAssignmentResponse,
  FormStatus,
  OnboardingFormApiErrorBody,
  OnboardingFormAuditEntry,
  OnboardingFormCollection,
  OnboardingFormDto,
  OnboardingFormListParams,
  OnboardingFormListResponse,
  OnboardingFormVersion,
  RegistrationType,
  UpdateOnboardingFormPayload,
} from "../types/onboarding-form.types";

const DEFAULT_API_BASE_URL = `${process.env.NEXT_PUBLIC_API_BASE_URL || "/api/v1"}/onboarding-forms`;

export type OnboardingFormRequestOptions = {
  apiBaseUrl?: string;
};

export type FieldTypeCatalogResponse =
  | FieldTypeMetadata[]
  | { items: FieldTypeMetadata[] };

export type CoreFieldCatalogResponse =
  | CoreFieldMetadata[]
  | { items: CoreFieldMetadata[] };

export type UpdateOnboardingFormResponse = {
  id: string;
  name: string;
  status: FormStatus;
  lifecycle?: string;
  is_active?: boolean;
  enterprise_type?: string | null;
  registration_type?: RegistrationType;
  sections_count?: number;
  fields_count?: number;
  updated_at?: string;
};

export type OnboardingFormActionResponse = {
  id: string;
  name?: string;
  status: FormStatus;
  lifecycle?: string;
  is_active?: boolean;
  current_version?: number;
  published_at?: string;
};

export type DuplicateOnboardingFormResponse = {
  id: string;
  name: string;
  status: FormStatus;
  sections_count: number;
  fields_count: number;
  created_at?: string;
};

export type DeleteOnboardingFormResponse = {
  id: string;
  status: FormStatus;
  message: string;
};

export class OnboardingFormApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: OnboardingFormApiErrorBody | undefined;

  constructor(status: number, body: OnboardingFormApiErrorBody | undefined, fallback: string) {
    const detail = body?.detail;
    const detailRecord = isRecord(detail) ? detail : undefined;
    const message =
      (typeof detail === "string" ? detail : undefined) ??
      body?.message ??
      (typeof detailRecord?.message === "string" ? detailRecord.message : undefined) ??
      fallback;
    super(message);
    this.name = "OnboardingFormApiError";
    this.status = status;
    this.code =
      body?.code ??
      body?.error_code ??
      (typeof detailRecord?.code === "string" ? detailRecord.code : undefined) ??
      (typeof detailRecord?.error_code === "string" ? detailRecord.error_code : undefined);
    this.body = body;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function apiUrl(path: string, options?: OnboardingFormRequestOptions): string {
  const base = (options?.apiBaseUrl ?? DEFAULT_API_BASE_URL).replace(/\/+$/, "");
  return `${base}${path}`;
}

async function requestJson<T>(
  path: string,
  options: OnboardingFormRequestOptions | undefined,
  init: RequestInit,
): Promise<T> {
  const response = await fetch(apiUrl(path, options), {
    ...init,
    cache: "no-store",
    credentials: "include",
  });
  if (!response.ok) {
    let body: OnboardingFormApiErrorBody | undefined;
    try {
      const parsed: unknown = await response.json();
      if (isRecord(parsed)) body = parsed;
    } catch {
      body = undefined;
    }
    throw new OnboardingFormApiError(response.status, body, `${response.status} ${response.statusText}`.trim());
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function jsonBody(body: unknown): Pick<RequestInit, "headers" | "body"> {
  return { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function formIdPath(formId: string): string {
  return `/${encodeURIComponent(formId)}`;
}

function queryFromParams(params?: OnboardingFormListParams): URLSearchParams {
  const query = new URLSearchParams();
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
    }
  }
  return query;
}

/** Loads the backend field renderer, value, validation, and upload metadata. */
export function getFieldTypes(options?: OnboardingFormRequestOptions): Promise<FieldTypeCatalogResponse> {
  return requestJson("/field-types", options, { method: "GET" });
}

/** Loads built-in field keys and their application property mappings. */
export function getCoreFields(options?: OnboardingFormRequestOptions): Promise<CoreFieldCatalogResponse> {
  return requestJson("/core-fields", options, { method: "GET" });
}

/** Lists forms using backend registration, scope, lifecycle/status, and pagination filters. */
export function getOnboardingForms(
  params?: OnboardingFormListParams,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormListResponse> {
  const query = queryFromParams(params);
  const queryString = query.toString();
  return requestJson(queryString ? `/?${queryString}` : "/", options, { method: "GET" });
}

/** Creates an onboarding form. */
export function createOnboardingForm(
  payload: CreateOnboardingFormPayload,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormDto> {
  return requestJson("/", options, { method: "POST", ...jsonBody(payload) });
}

/** Loads one form, including draft, published, and assignment metadata. */
export function getOnboardingFormById(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormDto> {
  return requestJson(formIdPath(formId), options, { method: "GET" });
}

/** Saves the draft version of a form. */
export function updateOnboardingForm(
  formId: string,
  payload: UpdateOnboardingFormPayload,
  options?: OnboardingFormRequestOptions,
): Promise<UpdateOnboardingFormResponse> {
  return requestJson(formIdPath(formId), options, { method: "PUT", ...jsonBody(payload) });
}

/** Archives a form without removing historical applications. */
export function deleteOnboardingForm(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<DeleteOnboardingFormResponse> {
  return requestJson(formIdPath(formId), options, { method: "DELETE" });
}

/** Publishes the current draft as the next immutable version. */
export function publishOnboardingForm(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormActionResponse> {
  return requestJson(`${formIdPath(formId)}/publish`, options, { method: "PUT" });
}

/** Stops offering an active form. */
export function deactivateOnboardingForm(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormActionResponse> {
  return requestJson(`${formIdPath(formId)}/deactivate`, options, { method: "PUT" });
}

/** Alias for deactivating a published form. */
export function unpublishOnboardingForm(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormActionResponse> {
  return deactivateOnboardingForm(formId, options);
}

/** Resumes offering a previously deactivated form. */
export function activateOnboardingForm(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormActionResponse> {
  return requestJson(`${formIdPath(formId)}/activate`, options, { method: "PUT" });
}

/** Retires a form from future applicant use. */
export function retireOnboardingForm(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormActionResponse> {
  return requestJson(`${formIdPath(formId)}/retire`, options, { method: "PUT" });
}

/** Restores a retired form without activating it. */
export function restoreOnboardingForm(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormActionResponse> {
  return requestJson(`${formIdPath(formId)}/restore`, options, { method: "PUT" });
}

/** Creates a draft copy of a form. */
export function duplicateOnboardingForm(
  formId: string,
  name: string,
  options?: OnboardingFormRequestOptions,
): Promise<DuplicateOnboardingFormResponse> {
  return requestJson(`${formIdPath(formId)}/duplicate`, options, {
    method: "POST",
    ...jsonBody({ name }),
  });
}

/** Loads the assignment scope for a form. */
export function getFormAssignments(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<FormAssignmentResponse> {
  return requestJson(`${formIdPath(formId)}/assignments`, options, { method: "GET" });
}

/** Saves assignment scope; a 409 error retains its structured conflict details. */
export function updateFormAssignments(
  formId: string,
  payload: { scope: string; assignment: FormAssignment },
  options?: OnboardingFormRequestOptions,
): Promise<FormAssignmentResponse> {
  return requestJson(`${formIdPath(formId)}/assignments`, options, {
    method: "PUT",
    ...jsonBody(payload),
  });
}

/** Lists immutable published versions. */
export function getFormVersions(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormCollection<OnboardingFormVersion>> {
  return requestJson(`${formIdPath(formId)}/versions`, options, { method: "GET" });
}

/** Loads one immutable form version. */
export function getFormVersionById(
  formId: string,
  versionId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormVersion> {
  return requestJson(`${formIdPath(formId)}/versions/${encodeURIComponent(versionId)}`, options, { method: "GET" });
}

/** Loads the audit history including before and after snapshots. */
export function getFormAudit(
  formId: string,
  options?: OnboardingFormRequestOptions,
): Promise<OnboardingFormCollection<OnboardingFormAuditEntry>> {
  return requestJson(`${formIdPath(formId)}/audit`, options, { method: "GET" });
}
