import { authenticatedFetch } from "@ihp/auth";

import type {
  CreateServicePayload,
  PaginatedServiceList,
  ServiceDto,
  ServiceListQuery,
  UpdateServicePayload,
} from "../types/service.types";
import { normalizeServiceDetailResponse } from "../service.models.ts";
import {
  parseServiceBannerUploadResponse,
  ServiceBannerUploadError,
  serviceBannerUploadErrorMessage,
  type ServiceBannerUploadResponse,
} from "../service-media";

type ServiceListResponse = ServiceDto[] | { items?: ServiceDto[] };
const SERVICES_API_BASE = "/api/v1/services";
const SERVICE_UPLOADS_API_PATH = "/api/v1/uploads/";
const serviceApiFetch = authenticatedFetch;

export type ServiceApiBase = string;

export type ProviderAssignedServicesRequest = {
  enterpriseId: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

function appendQueryValue(query: URLSearchParams, name: string, value: string | number | undefined) {
  if (value === undefined || value === "") {
    return;
  }

  query.set(name, String(value));
}

/** Builds the documented query string for the paginated Service list endpoint. */
export function buildServiceListUrl(params: ServiceListQuery = {}, apiBase: ServiceApiBase = SERVICES_API_BASE): string {
  const query = new URLSearchParams();

  appendQueryValue(query, "search", params.search?.trim());
  appendQueryValue(query, "tenant_id", params.tenant_id);
  appendQueryValue(query, "enterprise_id", params.enterprise_id);
  appendQueryValue(query, "category", params.category);
  appendQueryValue(query, "location_id", params.location_id);
  appendQueryValue(query, "status", params.status);
  appendQueryValue(query, "page", params.page);
  appendQueryValue(query, "page_size", params.page_size);

  const queryString = query.toString();
  return queryString ? `${apiBase}/?${queryString}` : `${apiBase}/`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function readServiceErrorDetail(value: unknown): string | null {
  if (!isRecord(value)) {
    return null;
  }

  const detail = value.detail;
  if (typeof detail === "string" && detail.trim()) {
    return detail.trim().slice(0, 300);
  }

  if (isRecord(detail) && typeof detail.message === "string" && detail.message.trim()) {
    return detail.message.trim().slice(0, 300);
  }

  if (typeof value.message === "string" && value.message.trim()) {
    return value.message.trim().slice(0, 300);
  }

  return null;
}

async function serviceMutationError(response: Response, action: "create" | "update"): Promise<Error> {
  const body = await response.json().catch(() => null) as unknown;
  const detail = readServiceErrorDetail(body);
  const code = isRecord(body) && isRecord(body.detail) && typeof body.detail.code === "string"
    ? body.detail.code
    : null;

  if (action === "update" && response.status === 409 && code === "CAPACITY_BELOW_BOOKINGS") {
    return new Error("This Service change would reduce capacity below existing bookings. Review affected bookings and adjust the value before saving.");
  }

  const suffix = detail ? `: ${detail}` : ".";
  return new Error(`Failed to ${action} service (${response.status} ${response.statusText})${suffix}`);
}

/** Validates the exact paginated Service list envelope documented by OpenAPI. */
export function normalizePaginatedServiceList(data: unknown): PaginatedServiceList {
  if (!isRecord(data) || !Array.isArray(data.items) || !isRecord(data.pagination)) {
    throw new Error("The services response is malformed.");
  }

  const { total, page, page_size: pageSize, total_pages: totalPages } = data.pagination;
  if (
    !isNonNegativeInteger(total) ||
    !isPositiveInteger(page) ||
    !isPositiveInteger(pageSize) ||
    !isNonNegativeInteger(totalPages)
  ) {
    throw new Error("The services pagination metadata is malformed.");
  }

  if (data.items.some((item) => !isRecord(item))) {
    throw new Error("The services response contains a malformed item.");
  }

  return {
    items: data.items as ServiceDto[],
    pagination: {
      total,
      page,
      page_size: pageSize,
      total_pages: totalPages,
    },
  };
}

/** Fetches one backend-paginated Service list page without changing legacy consumers. */
export async function getServicesPage(
  params: ServiceListQuery = {},
  signal?: AbortSignal,
  apiBase: ServiceApiBase = SERVICES_API_BASE,
): Promise<PaginatedServiceList> {
  const response = await serviceApiFetch(buildServiceListUrl(params, apiBase), {
    method: "GET",
    cache: "no-store",
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to load services (${response.status} ${response.statusText}).`);
  }

  return normalizePaginatedServiceList(await response.json());
}

/** Loads the authenticated Provider's assigned Services through the backend-scoped list endpoint. */
export async function getProviderAssignedServices(
  request: ProviderAssignedServicesRequest,
  signal?: AbortSignal,
): Promise<PaginatedServiceList> {
  return getServicesPage(
    {
      enterprise_id: request.enterpriseId,
      search: request.search,
      page: request.page,
      page_size: request.pageSize,
    },
    signal,
  );
}

/** Loads all pages of the authenticated Provider's assigned Services for filter options. */
export async function getAllProviderAssignedServices(
  request: ProviderAssignedServicesRequest,
  signal?: AbortSignal,
): Promise<ServiceDto[]> {
  const firstPage = await getProviderAssignedServices({ ...request, page: 1 }, signal);
  const totalPages = Math.max(1, firstPage.pagination.total_pages);
  const pages = [firstPage];

  for (let page = 2; page <= totalPages; page += 1) {
    pages.push(await getProviderAssignedServices({ ...request, page }, signal));
  }

  return pages.flatMap((page) => page.items);
}

export async function getServices(apiBase: ServiceApiBase = SERVICES_API_BASE): Promise<ServiceDto[]> {
  const response = await serviceApiFetch(`${apiBase}/`, {
    method: "GET",
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Failed to load services (${response.status} ${response.statusText}).`);
  }

  const data: ServiceListResponse = await response.json();

  if (Array.isArray(data)) {
    return data;
  }

  if (data && Array.isArray(data.items)) {
    return data.items;
  }

  return [];
}

export async function getServiceById(id: string, apiBase: ServiceApiBase = SERVICES_API_BASE): Promise<ServiceDto> {
  const response = await serviceApiFetch(`${apiBase}/${id}`, {
    method: "GET",
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Failed to load service (${response.status} ${response.statusText}).`);
  }

  return normalizeServiceDetailResponse(await response.json());
}

export async function createService(payload: CreateServicePayload, apiBase: ServiceApiBase = SERVICES_API_BASE): Promise<ServiceDto> {
  const response = await serviceApiFetch(`${apiBase}/`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await serviceMutationError(response, "create");
  }

  return response.json();
}

export async function updateService(
  id: string,
  payload: UpdateServicePayload,
  apiBase: ServiceApiBase = SERVICES_API_BASE,
): Promise<ServiceDto> {
  const response = await serviceApiFetch(`${apiBase}/${id}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await serviceMutationError(response, "update");
  }

  return normalizeServiceDetailResponse(await response.json());
}

/** Uploads one Service banner through the authenticated Marketplace API gateway. */
export async function uploadServiceBannerImage(file: File, uploadApiPath = SERVICE_UPLOADS_API_PATH): Promise<ServiceBannerUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", "services");

  let response: Response;
  try {
    response = await serviceApiFetch(uploadApiPath, {
      method: "POST",
      cache: "no-store",
      body: formData,
    });
  } catch {
    throw new ServiceBannerUploadError(0, serviceBannerUploadErrorMessage(0));
  }

  if (!response.ok) {
    throw new ServiceBannerUploadError(
      response.status,
      serviceBannerUploadErrorMessage(response.status),
    );
  }

  return parseServiceBannerUploadResponse(await response.json());
}

export async function deactivateService(id: string, apiBase: ServiceApiBase = SERVICES_API_BASE): Promise<ServiceDto> {
  return updateService(id, { service_status: false }, apiBase);
}

export async function activateService(id: string, apiBase: ServiceApiBase = SERVICES_API_BASE): Promise<ServiceDto> {
  return updateService(id, { service_status: true }, apiBase);
}
