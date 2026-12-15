"use client";

"use client";

import { EnterpriseDashboardScreen } from "@ihp/enterprise-dashboard";
import { useTranslation } from "react-i18next";
import { EnterpriseOnboardingBoundary } from "@ihp/enterprise-runtime";

import AppShell from "@/components/layout/AppShell";
import { buildEnterpriseOnboardingCopy } from "@/components/enterprise/CurrentEnterpriseGuard";

export default function AdminDashboardPage() {
  const { t } = useTranslation("enterpriseOnboarding");
  return (
    <AppShell>
      <EnterpriseOnboardingBoundary copy={buildEnterpriseOnboardingCopy(t)}>
        {() => <EnterpriseDashboardScreen routes={{ enterpriseHref: "/admin/enterprise", productsHref: "/admin/products", servicesHref: "/admin/services", createProductHref: "/admin/products/create", createServiceHref: "/admin/services/create", eventsHref: "/admin/events", trainingsHref: "/admin/trainings", integrationsHref: "/integrations", analyticsHref: "#" }} />}
      </EnterpriseOnboardingBoundary>
    </AppShell>
  );
}
