"use client";

import CurrentEnterpriseGuard from "@/components/enterprise/CurrentEnterpriseGuard";
import AppShell from "@/components/layout/AppShell";
import { ProviderServicesExperienceScreen, ServicesListScreen } from "@ihp/services";
import { isInternalUserRole, useAuth } from "@ihp/auth";
import { EnterpriseCatalogManagement } from "@/components/enterprise/EnterpriseCatalogManagement";

export default function AdminServicesPage() {
  const { roles, userId } = useAuth();
  const readOnly = isInternalUserRole(roles?.tenantRole);

  return (
    <CurrentEnterpriseGuard>
      {({ enterpriseId, enterpriseName }) => (
        <AppShell>
          {readOnly ? (
            <ProviderServicesExperienceScreen
              enterpriseId={enterpriseId}
              enterpriseName={enterpriseName}
              providerUserId={userId}
              detailHrefBase="/admin/services"
            />
          ) : (
            <EnterpriseCatalogManagement module="service">
              <ServicesListScreen
                enterpriseFilterId={enterpriseId}
                enterpriseName={enterpriseName}
                createHref="/admin/services/create"
                detailHrefBase="/admin/services"
                editHrefBase="/admin/services"
                readOnly={readOnly}
              />
            </EnterpriseCatalogManagement>
          )}
        </AppShell>
      )}
    </CurrentEnterpriseGuard>
  );
}
