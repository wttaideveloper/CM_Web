import type { EnterpriseDto, EnterpriseLocationDto } from "@ihp/enterprises";
import type { ReactNode } from "react";

import type { PaginatedServiceList } from "./service.types";

export type ServiceMode = "super-admin" | "enterprise-admin";
export type EnterpriseOptionsLoader = () => Promise<EnterpriseDto[]>;
export type EnterpriseLocationsLoader = (enterpriseId: string) => Promise<EnterpriseLocationDto[]>;
export type EnterpriseLocationLoader = (locationId: string) => Promise<EnterpriseLocationDto>;

export type ServiceProviderOption = {
  id: string;
  userId: string;
  fullName: string;
};

export type ServiceProviderOptionsLoader = () => Promise<ServiceProviderOption[]>;

export type ServicesListScreenProps = {
  enterpriseFilterId?: string;
  createHref?: string;
  detailHrefBase?: string;
  editHrefBase?: string;
  bookingManagementHref?: string;
  enterpriseName?: string;
  enterprisesLoader?: EnterpriseOptionsLoader;
  enterpriseLocationsLoader?: EnterpriseLocationsLoader;
  readOnly?: boolean;
};

/** Loads a server-authorized page of Services assigned to one authenticated provider. */
export type ProviderAssignedServicesLoader = (params: {
  providerUserId: string;
  enterpriseId: string;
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
  enterprisesLoader?: EnterpriseOptionsLoader;
  enterpriseLocationsLoader?: EnterpriseLocationsLoader;
};

export type ServiceDetailsScreenProps = {
  enterpriseFilterId?: string;
  listHref?: string;
  editHrefBase?: string;
  enterprisesLoader?: EnterpriseOptionsLoader;
  enterpriseLocationLoader?: EnterpriseLocationLoader;
  readOnly?: boolean;
  blogsTab?: (service: import("../types/service.types").ServiceDto) => ReactNode;
};

export type ServiceEditScreenProps = {
  enterpriseFilterId?: string;
  listHref?: string;
  detailHrefBase?: string;
  providerOptionsLoader?: ServiceProviderOptionsLoader;
  enterpriseLocationsLoader?: EnterpriseLocationsLoader;
};
