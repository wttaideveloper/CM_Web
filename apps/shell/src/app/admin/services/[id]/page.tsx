"use client";

import { useParams } from "next/navigation";
import { isInternalUserRole, useAuth } from "@ihp/auth";

import CurrentEnterpriseGuard from "@/components/enterprise/CurrentEnterpriseGuard";
import AppShell from "@/components/layout/AppShell";
import { ServiceDetailsScreen } from "@ihp/services";
import { EnterpriseCatalogManagement } from "@/components/enterprise/EnterpriseCatalogManagement";

export default function AdminServiceDetailsPage() {
  const { roles } = useAuth();
  const params = useParams<{ id: string }>();
  return (
    <CurrentEnterpriseGuard>
      {({ enterpriseId }) => (
        <AppShell>
          <EnterpriseCatalogManagement module="service" itemId={params.id}>
            <ServiceDetailsScreen
              enterpriseFilterId={enterpriseId}
              listHref="/admin/services"
              editHrefBase="/admin/services"
              readOnly={isInternalUserRole(roles?.tenantRole)}
            />
          </EnterpriseCatalogManagement>
        </AppShell>
      )}
    </CurrentEnterpriseGuard>
  );
}
