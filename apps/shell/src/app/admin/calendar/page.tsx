"use client";

import { useQuery } from "@tanstack/react-query";
import { isInternalUserRole, useAuth } from "@ihp/auth";
import { getAllProviderAssignedServices, getServicesPage, UnifiedCalendarPanel } from "@ihp/services";
import { EligibleProvidersApiError } from "@ihp/enterprise-runtime";

import AppShell from "@/components/layout/AppShell";
import CurrentEnterpriseGuard from "@/components/enterprise/CurrentEnterpriseGuard";
import { loadEnterpriseServiceProviderOptions } from "@/services/service-provider-options.service";

export default function ShellCalendarPage() {
  const { roles, userId } = useAuth();
  const provider = isInternalUserRole(roles?.tenantRole);
  return <AppShell><CurrentEnterpriseGuard>{({ enterpriseId, enterpriseName }) => provider
    ? <ProviderCalendar enterpriseId={enterpriseId} enterpriseName={enterpriseName} providerUserId={userId} />
    : <EnterpriseCalendar enterpriseId={enterpriseId} enterpriseName={enterpriseName} />}</CurrentEnterpriseGuard></AppShell>;
}

function EnterpriseCalendar({ enterpriseId, enterpriseName }: { enterpriseId: string; enterpriseName: string }) {
  const servicesQuery = useQuery({ queryKey: ["unified-calendar-services", enterpriseId], queryFn: ({ signal }) => loadEnterpriseServices(enterpriseId, signal), staleTime: 60_000 });
  const providersQuery = useQuery({
    queryKey: ["unified-calendar-providers", enterpriseId],
    queryFn: () => loadEnterpriseServiceProviderOptions(enterpriseId),
    staleTime: 60_000,
  });
  const providerOptionsErrorCode =
    providersQuery.error instanceof EligibleProvidersApiError
      ? providersQuery.error.code
      : providersQuery.isError
        ? "PROVIDER_CHECK_UNAVAILABLE"
        : null;
  return <UnifiedCalendarPanel
    role="enterprise"
    enterpriseId={enterpriseId}
    enterpriseName={enterpriseName}
    serviceOptions={servicesQuery.data ?? []}
    providerOptions={providersQuery.data ?? []}
    providerOptionsLoadFailed={providersQuery.isError}
    providerOptionsErrorCode={providerOptionsErrorCode}
    onRetryProviderOptions={() => void providersQuery.refetch()}
  />;
}

async function loadEnterpriseServices(enterpriseId: string, signal?: AbortSignal) {
  const first = await getServicesPage({ enterprise_id: enterpriseId, status: "active", page: 1, page_size: 100 }, signal);
  const pages = [first];
  for (let page = 2; page <= first.pagination.total_pages; page += 1) pages.push(await getServicesPage({ enterprise_id: enterpriseId, status: "active", page, page_size: 100 }, signal));
  return pages.flatMap((page) => page.items).filter((service) => service.enterprise_id === enterpriseId);
}

function ProviderCalendar({ enterpriseId, enterpriseName, providerUserId }: { enterpriseId: string; enterpriseName: string; providerUserId: string | null }) {
  const servicesQuery = useQuery({ queryKey: ["unified-calendar-provider-services", enterpriseId, providerUserId], queryFn: ({ signal }) => getAllProviderAssignedServices({ enterpriseId }, signal), enabled: Boolean(providerUserId), staleTime: 60_000 });
  return <UnifiedCalendarPanel role="provider" enterpriseId={enterpriseId} enterpriseName={enterpriseName} providerUserId={providerUserId} serviceOptions={servicesQuery.data ?? []} />;
}
