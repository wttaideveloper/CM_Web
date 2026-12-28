import type { EnterpriseDto, EnterpriseLocationDto } from "@ihp/enterprises";
import type { ReactNode } from "react";

import type { PaginatedServiceList } from "./service.types";
import type { ServiceMeetingProvidersLoader } from "../service-meeting.models";

export type ServiceMode = "super-admin" | "enterprise-admin";
export type EnterpriseOptionsLoader = () => Promise<EnterpriseDto[]>;
export type EnterpriseLocationsLoader = (enterpriseId: string) => Promise<EnterpriseLocationDto[]>;
export type EnterpriseLocationLoader = (locationId: string) => Promise<EnterpriseLocationDto>;
export type ServiceBookingsCountLoader = (
  serviceIds: readonly string[],
  signal?: AbortSignal,
) => Promise<Readonly<Record<string, number>>>;

export type ServiceProviderOption = {
  id: string;
  userId: string;
  fullName: string;
  businessType?: "individual_provider" | "organisation";
};
export type ServiceProviderOptionsLoader = (enterpriseId?: string) => Promise<ServiceProviderOption[]>;

export type ServicesListScreenProps = {
  enterpriseFilterId?: string;
  createHref?: string;
  detailHrefBase?: string;
  editHrefBase?: string;
  bookingManagementHref?: string;
  /** Optional batched loader for verified read-only booking totals by Service ID. */
  serviceBookingsCountLoader?: ServiceBookingsCountLoader;
  enterpriseName?: string;
  enterprisesLoader?: EnterpriseOptionsLoader;
  enterpriseLocationsLoader?: EnterpriseLocationsLoader;
  /** Optional server-side API base used by an application-specific BFF. */
  serviceApiBase?: string;
  /** Optional upload path used by an application-specific BFF. */
  serviceUploadsApiPath?: string;
  readOnly?: boolean;
};

export type ServiceBookingManagementScreenProps = {
  enterpriseId: string;
  enterpriseName?: string;
  /** Loads the existing enterprise-authorized Provider options for calendar filtering. */
  providerOptionsLoader?: ServiceProviderOptionsLoader;
};

/** Loads a server-authorized page of Services assigned to one authenticated provider. */
export type ProviderAssignedServicesLoader = (params: {
  providerUserId: string;
  enterpriseId: string;
  search?: string;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}) => Promise<PaginatedServiceList>;

export type ProviderMyServicesScreenProps = {
  /** Provider identity resolved from the authenticated session, never from route input. */
  providerUserId: string | null;
  /** Current Enterprise resolved by the authenticated tenant context. */
  enterpriseId: string;
  /** Must call a provider-scoped, backend-authorized endpoint. */
  assignedServicesLoader?: ProviderAssignedServicesLoader;
  detailHrefBase?: string;
};

export type ProviderServicesExperienceScreenProps = {
  /** Current Enterprise resolved from the authenticated tenant context. */
  enterpriseId: string;
  enterpriseName?: string;
  /** Provider identity from the authenticated session; never read from route input. */
  providerUserId: string | null;
  detailHrefBase?: string;
};

export type ServiceCreateScreenProps = {
  mode?: ServiceMode;
  redirectTo?: string;
  enterpriseId?: string;
  enterpriseName?: string;
  tenantId?: string;
  providerOptionsLoader?: ServiceProviderOptionsLoader;
  meetingProvidersLoader?: ServiceMeetingProvidersLoader;
  enterprisesLoader?: EnterpriseOptionsLoader;
  enterpriseLocationsLoader?: EnterpriseLocationsLoader;
  /** Optional server-side API base used by an application-specific BFF. */
  serviceApiBase?: string;
  /** Optional upload path used by an application-specific BFF. */
  serviceUploadsApiPath?: string;
};

export type ServiceDetailsScreenProps = {
  enterpriseFilterId?: string;
  listHref?: string;
  editHrefBase?: string;
  enterprisesLoader?: EnterpriseOptionsLoader;
  enterpriseLocationLoader?: EnterpriseLocationLoader;
  /** Optional server-side API base used by an application-specific BFF. */
  serviceApiBase?: string;
  /** Optional upload path used by an application-specific BFF. */
  serviceUploadsApiPath?: string;
  readOnly?: boolean;
  blogsTab?: (service: import("../types/service.types").ServiceDto) => ReactNode;
};

export type ServiceEditScreenProps = {
  mode?: ServiceMode;
  enterpriseFilterId?: string;
  listHref?: string;
  detailHrefBase?: string;
  providerOptionsLoader?: ServiceProviderOptionsLoader;
  meetingProvidersLoader?: ServiceMeetingProvidersLoader;
  enterpriseLocationsLoader?: EnterpriseLocationsLoader;
  /** Optional server-side API base used by an application-specific BFF. */
  serviceApiBase?: string;
  /** Optional upload path used by an application-specific BFF. */
  serviceUploadsApiPath?: string;
};
