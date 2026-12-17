"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";

import { useAuth } from "@ihp/auth";
import type { EnterpriseDto } from "@ihp/enterprises";

import { useTenant } from "./TenantContext";
import {
  getEnterpriseSetupState,
  type EnterpriseSetupState,
} from "./enterprise-onboarding.service";

type CurrentEnterpriseContextValue = {
  currentEnterprise: EnterpriseDto | null;
  enterpriseId: string | null;
  isLoadingEnterprise: boolean;
  enterpriseError: string | null;
  enterpriseSetupState: EnterpriseSetupState | null;
  enterpriseResolutionError: unknown;
  refreshCurrentEnterprise: () => Promise<void>;
};

const CurrentEnterpriseContext = createContext<CurrentEnterpriseContextValue | null>(null);

export function CurrentEnterpriseProvider({ children }: { children: ReactNode }) {
  const { authenticated, authReady, userId } = useAuth();
  const { tenantId, isLoadingTenant, tenantError } = useTenant();
  const enabled = authenticated && authReady && !isLoadingTenant && Boolean(tenantId);
  const enterpriseQuery = useQuery({
    queryKey: ["enterprise", "me", userId ?? "unauthenticated", tenantId ?? "unresolved"],
    queryFn: ({ signal }) => getEnterpriseSetupState(signal),
    enabled,
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const enterpriseSetupState = enabled ? enterpriseQuery.data ?? null : null;
  const currentEnterprise: EnterpriseDto | null = enterpriseSetupState?.state === "ready"
    ? enterpriseSetupState.enterprise
    : null;
  const isLoadingEnterprise = authenticated && (isLoadingTenant || (enabled && enterpriseQuery.isPending));
  const enterpriseResolutionError = enabled && enterpriseQuery.isError ? enterpriseQuery.error : null;

  const refreshCurrentEnterprise = useCallback(async () => {
    if (!enabled) return;
    const result = await enterpriseQuery.refetch();
    if (result.error) throw result.error;
  }, [enabled, enterpriseQuery]);

  const enterpriseError = enterpriseResolutionError instanceof Error
    ? enterpriseResolutionError.message
    : tenantError
      ? tenantError
      : enterpriseSetupState?.state === "multiple"
        ? "Multiple enterprises are linked to this organization. Contact support before selecting one."
        : enterpriseSetupState?.state === "deactivated"
          ? "The linked enterprise is unavailable. Contact support before continuing."
          : enterpriseSetupState?.state === "tenant_not_active"
            ? "The organization is not active yet. Complete organization approval before setting up an enterprise."
            : enterpriseSetupState?.state === "setup_required"
              ? "The tenant owner must complete enterprise setup before this portal is available."
              : enterpriseQuery.isError || (!isLoadingTenant && authenticated && !tenantId)
                ? "Unable to resolve the current enterprise."
                : null;

  const value = useMemo<CurrentEnterpriseContextValue>(
    () => ({
      currentEnterprise,
      enterpriseId: currentEnterprise?.id ?? null,
      isLoadingEnterprise,
      enterpriseError,
      enterpriseSetupState,
      enterpriseResolutionError,
      refreshCurrentEnterprise,
    }),
    [currentEnterprise, enterpriseError, enterpriseResolutionError, enterpriseSetupState, isLoadingEnterprise, refreshCurrentEnterprise],
  );

  return <CurrentEnterpriseContext.Provider value={value}>{children}</CurrentEnterpriseContext.Provider>;
}

/** Returns the current enterprise context when present; intended for Platform surfaces without an Enterprise tenant scope. */
export function useOptionalCurrentEnterprise(): CurrentEnterpriseContextValue | null {
  return useContext(CurrentEnterpriseContext);
}

export function useCurrentEnterprise() {
  const context = useOptionalCurrentEnterprise();

  if (!context) {
    throw new Error("useCurrentEnterprise must be used within CurrentEnterpriseProvider.");
  }

  return context;
}
