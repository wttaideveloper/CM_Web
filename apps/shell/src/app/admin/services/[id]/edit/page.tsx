"use client";

import CurrentEnterpriseGuard from "@/components/enterprise/CurrentEnterpriseGuard";
import EnterpriseListingManagementGuard from "@/components/enterprise/EnterpriseListingManagementGuard";
import AppShell from "@/components/layout/AppShell";
import { loadEnterpriseServiceProviderOptions } from "@/services/service-provider-options.service";
import { ServiceEditScreen } from "@ihp/services";
import { getMeetingProviders } from "@ihp/enterprise-settings";

export default function AdminEditServicePage() {
  return (
    <EnterpriseListingManagementGuard redirectTo="/admin/services">
      <CurrentEnterpriseGuard>
      {({ enterpriseId }) => (
        <AppShell>
          <ServiceEditScreen
            enterpriseFilterId={enterpriseId}
            listHref="/admin/services"
            detailHrefBase="/admin/services"
            providerOptionsLoader={(enterpriseId) => loadEnterpriseServiceProviderOptions(enterpriseId)}
            meetingProvidersLoader={getMeetingProviders}
          />
        </AppShell>
      )}
      </CurrentEnterpriseGuard>
    </EnterpriseListingManagementGuard>
  );
}
