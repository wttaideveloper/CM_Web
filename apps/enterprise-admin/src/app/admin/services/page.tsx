"use client";

import { ProviderServicesExperienceScreen, ServicesListScreen } from "@ihp/services";
import CurrentEnterpriseGuard from "@/components/CurrentEnterpriseGuard";
import { isInternalUserRole, useAuth } from "@ihp/auth";
import { EnterpriseCatalogManagement } from "@/components/EnterpriseCatalogManagement";

export default function EnterpriseServicesPage() {
  const { roles, userId } = useAuth();
  const readOnly = isInternalUserRole(roles?.tenantRole);
  return (
    <CurrentEnterpriseGuard>
      {({ enterpriseId, enterpriseName }) => (
        readOnly ? (
          <ProviderServicesExperienceScreen
            enterpriseId={enterpriseId}
            enterpriseName={enterpriseName}
            providerUserId={userId}
            detailHrefBase="/admin/services"
          />
        ) : (
          <EnterpriseCatalogManagement module="service"><ServicesListScreen
            enterpriseFilterId={enterpriseId}
            enterpriseName={enterpriseName}
            createHref="/admin/services/create"
            detailHrefBase="/admin/services"
            editHrefBase="/admin/services"
            bookingManagementHref="/admin/services/bookings"
            readOnly={readOnly}
          /></EnterpriseCatalogManagement>
        )
      )}
    </CurrentEnterpriseGuard>
  );
}
