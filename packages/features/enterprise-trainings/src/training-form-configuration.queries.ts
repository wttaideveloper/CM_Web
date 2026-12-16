"use client";

import { useQuery } from "@tanstack/react-query";
import { useOptionalAuth } from "@ihp/auth";
import { useOptionalCurrentEnterprise, useOptionalTenant } from "@ihp/enterprise-runtime";
import { getTrainingFormConfigActive, getTrainingHistoricalFormConfiguration } from "./training-form-config.service";

/** Stable query keys for Training form-configuration resolution. */
export const trainingFormConfigurationQueryKeys = {
  active: (tenantId: string | null = null, enterpriseId: string | null = null) => ["trainings", "form-configuration", "active", tenantId, enterpriseId] as const,
  historical: (trainingId: string) => ["trainings", "form-configuration", "historical", trainingId] as const,
};

/** Resolves the active Training form configuration — refetches on window focus so super admin global edits appear immediately. */
export function useActiveTrainingFormConfiguration(enabled = true) {
  // Platform Super Admin renders Training form details without tenant/enterprise providers;
  // the optional readers keep this query usable there without changing Enterprise behavior.
  const authReady = useOptionalAuth()?.authReady ?? true;
  const tenantId = useOptionalTenant()?.tenantId ?? null;
  const enterpriseId = useOptionalCurrentEnterprise()?.enterpriseId ?? null;
  return useQuery({
    queryKey: trainingFormConfigurationQueryKeys.active(tenantId, enterpriseId),
    queryFn: () => getTrainingFormConfigActive(enterpriseId),
    enabled: enabled && authReady,
    staleTime: 0,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
  });
}

/** Resolves only the immutable form version associated with the supplied Training. */
export function useTrainingHistoricalFormConfiguration(trainingId: string | undefined, enabled = true) {
  return useQuery({ queryKey: trainingFormConfigurationQueryKeys.historical(trainingId ?? ""), queryFn: () => getTrainingHistoricalFormConfiguration(trainingId ?? ""), enabled: enabled && Boolean(trainingId), staleTime: 30_000, retry: 1 });
}
