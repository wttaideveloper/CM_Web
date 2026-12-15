"use client";

import { EnterpriseDashboardScreen } from "@ihp/enterprise-dashboard";
import { useTranslation } from "react-i18next";
import { EnterpriseOnboardingBoundary } from "@ihp/enterprise-runtime";

import { getShellRoute } from "@/lib/shell-route";
import { buildEnterpriseOnboardingCopy } from "@/components/CurrentEnterpriseGuard";

export default function EnterpriseDashboardPage() {
  const { t } = useTranslation("enterpriseOnboarding");
  return (
    <EnterpriseOnboardingBoundary copy={buildEnterpriseOnboardingCopy(t)}>
      {() => <EnterpriseDashboardScreen routes={{ enterpriseHref: "/admin/enterprise", productsHref: "/admin/products", servicesHref: "/admin/services", createProductHref: "/admin/products/create", createServiceHref: "/admin/services/create", eventsHref: "/admin/events", trainingsHref: "/admin/trainings", integrationsHref: getShellRoute("/integrations"), analyticsHref: "#" }} />}
    </EnterpriseOnboardingBoundary>
  );
}
