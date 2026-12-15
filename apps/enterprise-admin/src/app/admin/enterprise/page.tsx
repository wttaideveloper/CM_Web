"use client";

import { EnterpriseDetailsScreen } from "@ihp/enterprises";
import { resolveEnterprisePortalRole, useAuth } from "@ihp/auth";
import { useTranslation } from "react-i18next";

import {
  loadEnterpriseProductSummaries,
  loadEnterpriseServiceSummaries,
} from "@/adapters/enterprise-screen-loaders";
import CurrentEnterpriseGuard, { buildEnterpriseProfileReminderCopy } from "@/components/CurrentEnterpriseGuard";

export default function EnterprisePage() {
  const { user } = useAuth();
  const { t } = useTranslation("enterpriseOnboarding");
  return (
    <CurrentEnterpriseGuard>
      {({ enterpriseId }) => (
        <EnterpriseDetailsScreen
          enterpriseId={enterpriseId}
          enterpriseCatalogOnly
          allowEnterpriseSelector={false}
          editHref="/admin/enterprise/edit"
          productCreateHref="/admin/products/create"
          serviceCreateHref="/admin/services/create"
          enterpriseProductsLoader={loadEnterpriseProductSummaries}
          enterpriseServicesLoader={loadEnterpriseServiceSummaries}
          profileReminder={{ canEdit: resolveEnterprisePortalRole(user?.membership?.tenantRole ?? user?.roles?.tenantRole) === "owner", copy: buildEnterpriseProfileReminderCopy(t) }}
          emptyValue="—"
        />
      )}
    </CurrentEnterpriseGuard>
  );
}
