"use client";

import { ServiceEditScreen } from "@ihp/services";
import { getMeetingProviders } from "@ihp/enterprise-settings";
import { loadEnterpriseServiceProviderOptions } from "@/adapters/service-provider-options";
import CurrentEnterpriseGuard from "@/components/CurrentEnterpriseGuard";
import EnterpriseListingManagementGuard from "@/components/EnterpriseListingManagementGuard";

export default function EnterpriseServiceEditPage() {
  return (
    <EnterpriseListingManagementGuard redirectTo="/admin/services">
      <CurrentEnterpriseGuard>
      {({ enterpriseId }) => (
        <ServiceEditScreen
          mode="enterprise-admin"
          enterpriseFilterId={enterpriseId}
          listHref="/admin/services"
          detailHrefBase="/admin/services"
          providerOptionsLoader={(enterpriseId) => loadEnterpriseServiceProviderOptions(enterpriseId)}
          meetingProvidersLoader={getMeetingProviders}
        />
      )}
      </CurrentEnterpriseGuard>
    </EnterpriseListingManagementGuard>
  );
}
