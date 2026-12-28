"use client";

import CurrentEnterpriseGuard from "@/components/enterprise/CurrentEnterpriseGuard";
import EnterpriseListingManagementGuard from "@/components/enterprise/EnterpriseListingManagementGuard";
import { useTenant } from "@/contexts/TenantContext";
import AppShell from "@/components/layout/AppShell";
import { loadEnterpriseServiceProviderOptions } from "@/services/service-provider-options.service";
import { ServiceCreateScreen } from "@ihp/services";
import { getMeetingProviders } from "@ihp/enterprise-settings";

export default function AdminCreateServicePage() {
  const { tenantId } = useTenant();

  return (
    <EnterpriseListingManagementGuard redirectTo="/admin/services">
      <CurrentEnterpriseGuard>
      {({ enterpriseId, enterpriseName }) => (
        <AppShell>
          <ServiceCreateScreen
            mode="enterprise-admin"
            redirectTo="/admin/services"
            enterpriseId={enterpriseId}
            enterpriseName={enterpriseName}
            tenantId={tenantId ?? undefined}
            providerOptionsLoader={(enterpriseId) => loadEnterpriseServiceProviderOptions(enterpriseId)}
            meetingProvidersLoader={getMeetingProviders}
          />
        </AppShell>
      )}
      </CurrentEnterpriseGuard>
    </EnterpriseListingManagementGuard>
  );
}
