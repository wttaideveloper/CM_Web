"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { getPlatformEnterpriseTenants, getPlatformEnterprises } from "@ihp/platform-enterprises";
import type { AssignmentTenantOption } from "./components/AssignmentEditor";
import type { CreateTrainingFormConfigurationRequest, UpdateTrainingFormConfigurationAssignmentsRequest, UpdateTrainingFormConfigurationRequest } from "./model/training-form-configuration-api.types";
import type { CoreFieldRegistryItem, FormConfigurationListItem } from "./model/form-configuration.types";
import { activateTrainingFormConfiguration, createTrainingFormConfiguration, deactivateTrainingFormConfiguration, deleteTrainingFormConfiguration, getTrainingFormConfiguration, getTrainingFormConfigurationAssignments, getTrainingFormConfigurationAudit, getTrainingFormConfigurationVersion, getTrainingFormFieldRegistry, listTrainingFormConfigurationVersions, listTrainingFormConfigurations, publishTrainingFormConfiguration, retireTrainingFormConfiguration, updateTrainingFormConfiguration, updateTrainingFormConfigurationAssignments } from "./services/training-form-configurations.service";
import { TRAINING_ACTIVE_FORM_CONFIGURATION_QUERY_KEY } from "./model/training-form-configuration-cache-keys";
import { normalizeTrainingRenderer } from "./model/training-form-renderer-registry";

/** Stable query-key factory for the Training Form Configuration domain. */
export const trainingFormConfigurationKeys = {
  all: ["platform", "training-form-configurations"] as const,
  list: () => [...trainingFormConfigurationKeys.all, "list"] as const,
  fieldRegistry: () => [...trainingFormConfigurationKeys.all, "field-registry"] as const,
  detail: (configurationId: string) => [...trainingFormConfigurationKeys.all, "detail", configurationId] as const,
  versions: (configurationId: string) => [...trainingFormConfigurationKeys.detail(configurationId), "versions"] as const,
  version: (configurationId: string, versionId: string) => [...trainingFormConfigurationKeys.versions(configurationId), versionId] as const,
  assignments: (configurationId: string) => [...trainingFormConfigurationKeys.detail(configurationId), "assignments"] as const,
  audit: (configurationId: string) => [...trainingFormConfigurationKeys.detail(configurationId), "audit"] as const,
  assignableTenants: () => [...trainingFormConfigurationKeys.all, "assignable-tenants"] as const,
};

/** Backward-compatible key for the existing list screen. */
export const trainingFormConfigurationListQueryKey = trainingFormConfigurationKeys.list();
/** Backward-compatible key for the existing field-registry screen. */
export const trainingFormFieldRegistryQueryKey = trainingFormConfigurationKeys.fieldRegistry();

/** Refreshes the active configuration cached by Enterprise Trainings via the shared key prefix. */
async function invalidateEnterpriseActiveConfiguration(queryClient: QueryClient): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: TRAINING_ACTIVE_FORM_CONFIGURATION_QUERY_KEY });
}

function toBuilderRegistryRenderer(renderer: string): string {
  return normalizeTrainingRenderer(renderer);
}
function toBuilderRegistryItem(field: Awaited<ReturnType<typeof getTrainingFormFieldRegistry>>[number]): CoreFieldRegistryItem {
  return { key: field.key, displayName: field.display_name, valueType: field.value_type, allowedRenderers: field.allowed_renderers.map(toBuilderRegistryRenderer), defaultRenderer: toBuilderRegistryRenderer(field.default_renderer), requiredByDomain: field.required_by_domain, removable: field.removable, hideable: field.hideable, options: field.options ?? [], valueSource: field.value_source, sourceEndpoint: field.source_endpoint, dependsOn: field.depends_on, configurable: { label: field.configurable.label, section: field.configurable.section, position: field.configurable.position, required: field.configurable.required, renderer: field.configurable.renderer, placeholder: field.configurable.placeholder, helpText: field.configurable.help_text, validation: field.configurable.validation } };
}

function isRemovedTrainingScheduleTimeField(field: Awaited<ReturnType<typeof getTrainingFormFieldRegistry>>[number]): boolean {
  const key = field.key.replace(/^(core_|custom_)/, "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const label = field.display_name.trim().toLowerCase().replace(/[\s-]+/g, " ");
  return key === "start_time" || key === "end_time" || label === "start time" || label === "end time";
}

function toListItem(configuration: Awaited<ReturnType<typeof listTrainingFormConfigurations>>[number]): FormConfigurationListItem {
  return { id: configuration.id, name: configuration.name, description: configuration.description, scope: configuration.scope, status: configuration.status, active: configuration.is_active, currentVersion: configuration.current_version, createdAt: configuration.created_at, updatedAt: configuration.updated_at, publishedAt: configuration.published_at };
}

/** Reads configuration summaries for the existing Platform Admin list screen. */
export function useTrainingFormConfigurations(enabled = true) { return useQuery({ queryKey: trainingFormConfigurationKeys.list(), queryFn: async () => (await listTrainingFormConfigurations()).map(toListItem), enabled, retry: 1 }); }
/** Reads and maps the backend registry for the existing builder model. */
export function useTrainingFormFieldRegistry() { return useQuery({ queryKey: trainingFormConfigurationKeys.fieldRegistry(), queryFn: async () => (await getTrainingFormFieldRegistry()).filter((field) => !isRemovedTrainingScheduleTimeField(field)).map(toBuilderRegistryItem), retry: 1, staleTime: 60_000 }); }
/** Reads one persisted configuration. */
export function useTrainingFormConfiguration(configurationId: string | undefined) { return useQuery({ queryKey: trainingFormConfigurationKeys.detail(configurationId ?? ""), queryFn: () => getTrainingFormConfiguration(configurationId ?? ""), enabled: Boolean(configurationId), retry: 1 }); }
/** Reads immutable versions for one configuration. */
export function useTrainingFormConfigurationVersions(configurationId: string | undefined) { return useQuery({ queryKey: trainingFormConfigurationKeys.versions(configurationId ?? ""), queryFn: () => listTrainingFormConfigurationVersions(configurationId ?? ""), enabled: Boolean(configurationId), retry: 1 }); }
/** Reads one immutable configuration version. */
export function useTrainingFormConfigurationVersion(configurationId: string | undefined, versionId: string | undefined) { return useQuery({ queryKey: trainingFormConfigurationKeys.version(configurationId ?? "", versionId ?? ""), queryFn: () => getTrainingFormConfigurationVersion(configurationId ?? "", versionId ?? ""), enabled: Boolean(configurationId && versionId), retry: 1 }); }
/** Reads tenant assignments for one configuration. */
export function useTrainingFormConfigurationAssignments(configurationId: string | undefined, enabled = true) { return useQuery({ queryKey: trainingFormConfigurationKeys.assignments(configurationId ?? ""), queryFn: () => getTrainingFormConfigurationAssignments(configurationId ?? ""), enabled: Boolean(configurationId) && enabled, retry: 1 }); }
/** Reads audit history for one configuration. */
export function useTrainingFormConfigurationAudit(configurationId: string | undefined, isEnabled = true) { return useQuery({ queryKey: trainingFormConfigurationKeys.audit(configurationId ?? ""), queryFn: () => getTrainingFormConfigurationAudit(configurationId ?? ""), enabled: Boolean(configurationId) && isEnabled, retry: 1 }); }
/** Reads canonical Enterprise-module tenant UUIDs through the authenticated Platform BFF — same source as Event Form Configuration. */
export function useTrainingFormConfigurationTenantOptions(enabled = true) {
  return useQuery({
    queryKey: trainingFormConfigurationKeys.assignableTenants(),
    queryFn: async (): Promise<AssignmentTenantOption[]> => {
      const [response, enterprises] = await Promise.all([
        getPlatformEnterpriseTenants(),
        getPlatformEnterprises(),
      ]);
      const linkedTenantIds = new Set(
        enterprises
          .map((enterprise) => enterprise.tenant_id)
          .filter((tenantId): tenantId is string => Boolean(tenantId)),
      );
      return response.items
        .filter((tenant) => linkedTenantIds.has(tenant.id))
        .map((tenant) => ({ id: tenant.id, name: tenant.name, slug: tenant.slug }));
    },
    enabled,
    retry: 1,
    staleTime: 60_000,
  });
}
/** Creates a configuration and refreshes the configuration collection. */
export function useCreateTrainingFormConfiguration() { const queryClient = useQueryClient(); return useMutation({ mutationFn: createTrainingFormConfiguration, onSuccess: async (created) => { const createdItem = toListItem(created); queryClient.setQueryData<FormConfigurationListItem[]>(trainingFormConfigurationKeys.list(), (current) => [createdItem, ...(current ?? []).filter((item) => item.id !== createdItem.id)]); await queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.list() }); } }); }
/** Updates a configuration and refreshes its list and detail projections. */
export function useUpdateTrainingFormConfiguration() { const queryClient = useQueryClient(); return useMutation({ mutationFn: ({ configurationId, payload }: { configurationId: string; payload: UpdateTrainingFormConfigurationRequest }) => updateTrainingFormConfiguration(configurationId, payload), onSuccess: async (_data, variables) => { await Promise.all([queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.list() }), queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.detail(variables.configurationId) })]); } }); }
/** Deletes a configuration and removes stale detail data. */
export function useDeleteTrainingFormConfiguration() { const queryClient = useQueryClient(); return useMutation({ mutationFn: deleteTrainingFormConfiguration, onSuccess: async (_data, configurationId) => { queryClient.removeQueries({ queryKey: trainingFormConfigurationKeys.detail(configurationId) }); await queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.list() }); } }); }
/** Publishes a configuration and refreshes the changed lifecycle and version state. */
export function usePublishTrainingFormConfiguration() { const queryClient = useQueryClient(); return useMutation({ mutationFn: publishTrainingFormConfiguration, onSuccess: async (_data, configurationId) => { await Promise.all([queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.list() }), queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.detail(configurationId) }), queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.versions(configurationId) }), invalidateEnterpriseActiveConfiguration(queryClient)]); } }); }
/** Activates a configuration and refreshes its lifecycle state. */
export function useActivateTrainingFormConfiguration() { const queryClient = useQueryClient(); return useMutation({ mutationFn: activateTrainingFormConfiguration, onSuccess: async (_data, configurationId) => { await Promise.all([queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.list() }), queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.detail(configurationId) }), invalidateEnterpriseActiveConfiguration(queryClient)]); } }); }
/** Deactivates a configuration and refreshes its lifecycle state. */
export function useDeactivateTrainingFormConfiguration() { const queryClient = useQueryClient(); return useMutation({ mutationFn: deactivateTrainingFormConfiguration, onSuccess: async (_data, configurationId) => { await Promise.all([queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.list() }), queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.detail(configurationId) }), invalidateEnterpriseActiveConfiguration(queryClient)]); } }); }
/** Retires a configuration and refreshes its lifecycle projections. */
export function useRetireTrainingFormConfiguration() { const queryClient = useQueryClient(); return useMutation({ mutationFn: retireTrainingFormConfiguration, onSuccess: async (_data, configurationId) => { await Promise.all([queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.list() }), queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.detail(configurationId) }), queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.versions(configurationId) }), invalidateEnterpriseActiveConfiguration(queryClient)]); } }); }
/** Replaces assignments and refreshes their detail projection. */
export function useUpdateTrainingFormConfigurationAssignments() { const queryClient = useQueryClient(); return useMutation({ mutationFn: ({ configurationId, payload }: { configurationId: string; payload: UpdateTrainingFormConfigurationAssignmentsRequest }) => updateTrainingFormConfigurationAssignments(configurationId, payload), onSuccess: async (_data, variables) => { await Promise.all([queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.assignments(variables.configurationId) }), queryClient.invalidateQueries({ queryKey: trainingFormConfigurationKeys.detail(variables.configurationId) })]); } }); }
