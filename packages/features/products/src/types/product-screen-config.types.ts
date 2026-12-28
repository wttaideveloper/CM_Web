import type { EnterpriseDto, EnterpriseLocationDto } from "@ihp/enterprises";
import type { ReactNode } from "react";

export type ProductMode = "super-admin" | "enterprise-admin";
export type EnterpriseOptionsLoader = () => Promise<EnterpriseDto[]>;
export type EnterpriseLocationsLoader = (enterpriseId: string) => Promise<EnterpriseLocationDto[]>;
export type EnterpriseLocationLoader = (locationId: string) => Promise<EnterpriseLocationDto>;
export type ProductProviderOption = {
  userId: string;
  fullName: string;
  businessType?: "individual_provider" | "organisation";
};
export type ProductProviderOptionsLoader = (enterpriseId?: string) => Promise<ProductProviderOption[]>;
export type ProductCountryOption = {
  code: string;
  name: string;
};
export type ProductCountryOptionsLoader = () => Promise<readonly ProductCountryOption[]>;

export type ProductsListScreenProps = {
  enterpriseFilterId?: string;
  createHref?: string;
  detailHrefBase?: string;
  editHrefBase?: string;
  enterpriseName?: string;
  enterprisesLoader?: EnterpriseOptionsLoader;
  enterpriseLocationsLoader?: EnterpriseLocationsLoader;
  readOnly?: boolean;
};

export type ProductCreateScreenProps = {
  mode?: ProductMode;
  redirectTo?: string;
  enterpriseId?: string;
  enterpriseName?: string;
  tenantId?: string;
  enterprisesLoader?: EnterpriseOptionsLoader;
  enterpriseLocationsLoader?: EnterpriseLocationsLoader;
  providerOptionsLoader?: ProductProviderOptionsLoader;
  countryOptionsLoader?: ProductCountryOptionsLoader;
};

export type ProductDetailsScreenProps = {
  enterpriseFilterId?: string;
  listHref?: string;
  editHrefBase?: string;
  enterprisesLoader?: EnterpriseOptionsLoader;
  enterpriseLocationLoader?: EnterpriseLocationLoader;
  readOnly?: boolean;
  blogsTab?: (product: import("../types/product.types").ProductDto) => ReactNode;
};

export type ProductEditScreenProps = {
  enterpriseFilterId?: string;
  listHref?: string;
  detailHrefBase?: string;
  enterpriseLocationsLoader?: EnterpriseLocationsLoader;
  providerOptionsLoader?: ProductProviderOptionsLoader;
  countryOptionsLoader?: ProductCountryOptionsLoader;
};
