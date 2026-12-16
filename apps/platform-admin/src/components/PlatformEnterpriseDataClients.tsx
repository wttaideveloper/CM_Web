"use client";

import { PlatformAttributesScreen } from "@ihp/platform-attributes";
import { useParams } from "next/navigation";
import { EnterpriseEditScreen } from "@ihp/enterprises";
import {
  ProductCreateScreen,
  ProductDetailsScreen,
  ProductEditScreen,
} from "@ihp/products";
import {
  ServiceCreateScreen,
  ServiceDetailsScreen,
  ServiceEditScreen,
  ServicesListScreen,
} from "@ihp/services";
import { PlatformCatalogManagement } from "./PlatformCatalogManagement";
import { PlatformProductsCatalog } from "./PlatformProductsCatalog";
import {
  getPlatformEnterpriseById,
  getPlatformEnterpriseLocationById,
  getPlatformEnterpriseLocations,
  getPlatformEnterprises,
  updatePlatformEnterprise,
} from "@ihp/platform-enterprises";
import { getPlatformAdminServiceBookingCountMap } from "@/lib/platform-service-bookings";

export function PlatformAttributesWithEnterpriseData() {
  return <PlatformAttributesScreen enterprisesLoader={getPlatformEnterprises} />;
}

export function PlatformEnterpriseEditWithEnterpriseData() {
  return <EnterpriseEditScreen enterpriseLoader={getPlatformEnterpriseById} enterpriseUpdater={updatePlatformEnterprise} />;
}

export function PlatformProductsListWithEnterpriseData() {
  return <PlatformCatalogManagement module="product"><PlatformProductsCatalog /></PlatformCatalogManagement>;
}

export function PlatformProductCreateWithEnterpriseData() {
  return <ProductCreateScreen enterprisesLoader={getPlatformEnterprises} enterpriseLocationsLoader={getPlatformEnterpriseLocations} />;
}

export function PlatformProductDetailsWithEnterpriseData() {
  const params = useParams<{ id: string }>();
  return <PlatformCatalogManagement module="product" itemId={params.id}><ProductDetailsScreen enterprisesLoader={getPlatformEnterprises} enterpriseLocationLoader={getPlatformEnterpriseLocationById} readOnly /></PlatformCatalogManagement>;
}

export function PlatformProductEditWithEnterpriseData() {
  return <ProductEditScreen enterpriseLocationsLoader={getPlatformEnterpriseLocations} />;
}

export function PlatformServicesListWithEnterpriseData() {
  return <PlatformCatalogManagement module="service"><ServicesListScreen enterprisesLoader={getPlatformEnterprises} serviceApiBase="/api/platform-super-admin/services" bookingManagementHref="/services/bookings" serviceBookingsCountLoader={getPlatformAdminServiceBookingCountMap} /></PlatformCatalogManagement>;
}

export function PlatformServiceCreateWithEnterpriseData() {
  return <ServiceCreateScreen enterprisesLoader={getPlatformEnterprises} enterpriseLocationsLoader={getPlatformEnterpriseLocations} serviceApiBase="/api/platform-super-admin/services" serviceUploadsApiPath="/api/platform-super-admin/services/uploads/" />;
}

export function PlatformServiceDetailsWithEnterpriseData() {
  const params = useParams<{ id: string }>();
  return <PlatformCatalogManagement module="service" itemId={params.id}><ServiceDetailsScreen enterprisesLoader={getPlatformEnterprises} enterpriseLocationLoader={getPlatformEnterpriseLocationById} serviceApiBase="/api/platform-super-admin/services" /></PlatformCatalogManagement>;
}

export function PlatformServiceEditWithEnterpriseData() {
  return <ServiceEditScreen enterpriseLocationsLoader={getPlatformEnterpriseLocations} serviceApiBase="/api/platform-super-admin/services" serviceUploadsApiPath="/api/platform-super-admin/services/uploads/" />;
}
