"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfigurationBuilder } from "../components/ConfigurationBuilder";
import { TrainingConfigurationHistoryPanels } from "../components/TrainingConfigurationHistoryPanels";
import { trainingFormConfigurationCopy as copy } from "../constants/training-form-configuration-copy";
import { useActivateTrainingFormConfiguration, useCreateTrainingFormConfiguration, useDeactivateTrainingFormConfiguration, useDeleteTrainingFormConfiguration, useTrainingFormConfiguration, useTrainingFormConfigurationAssignments, useTrainingFormConfigurationTenantOptions, useTrainingFormConfigurations, useTrainingFormFieldRegistry, usePublishTrainingFormConfiguration, useRetireTrainingFormConfiguration, useUpdateTrainingFormConfiguration, useUpdateTrainingFormConfigurationAssignments } from "../training-form-configurations.queries";
import { toBuilderTrainingFormConfiguration, toTrainingFormConfigurationCreateCandidate, toTrainingFormConfigurationPatchCandidate } from "../model/training-form-configuration.mappers";
import { getConfigurationActions } from "../model/configuration-actions";
import { friendlyTrainingFormConfigurationError } from "../model/training-form-configuration-errors";
import { hasDuplicateConfigurationName } from "../model/configuration-name";
import { createMockConfiguration } from "../model/form-configuration.mock";
import type { FormConfiguration } from "../model/form-configuration.types";
import { getTrainingFormConfiguration, getTrainingFormConfigurationAssignments } from "../services/training-form-configurations.service";

/** Hosts persisted Training configuration editing while keeping the route adapter thin. */
export function TrainingFormConfigurationEditorScreen({ id, mode }: { id?: string; mode: "create" | "view" | "edit" }) {
  const router = useRouter();
  const [lifecycleError, setLifecycleError] = useState("");
  const [lifecycleSuccess, setLifecycleSuccess] = useState("");
  const [assignmentRecovery, setAssignmentRecovery] = useState<{ id: string; message: string } | null>(null);
  const isCreate = mode === "create";
  const registry = useTrainingFormFieldRegistry();
  const configuration = useTrainingFormConfiguration(isCreate ? undefined : id);
  const isReadOnly = mode === "view" || configuration.data?.status === "retired";
  const configurations = useTrainingFormConfigurations();
  const assignments = useTrainingFormConfigurationAssignments(isCreate ? undefined : id);
  const tenantOptions = useTrainingFormConfigurationTenantOptions();
  const create = useCreateTrainingFormConfiguration();
  const update = useUpdateTrainingFormConfiguration();
  const publish = usePublishTrainingFormConfiguration();
  const activate = useActivateTrainingFormConfiguration();
  const deactivate = useDeactivateTrainingFormConfiguration();
  const remove = useDeleteTrainingFormConfiguration();
  const retire = useRetireTrainingFormConfiguration();
  const saveAssignments = useUpdateTrainingFormConfigurationAssignments();
  const apiConfiguration = configuration.data;
  const builderConfiguration = isCreate
    ? (() => {
        const base = createMockConfiguration("new-training-form", registry.data ?? []);
        // Override with training's 6 seeded sections (basic, delivery, schedule, pricing, media, additional) instead of event's 7
        const trainingSections = Object.entries(copy.seededSections).map(([key, name], index) => ({
          localId: `section-${key}`,
          serverId: null,
          stableKey: `section_${key}`,
          name,
          description: "",
          enabled: true,
          position: index + 1,
        }));
        const trainingFields = base.fields.filter(f => trainingSections.some(s => s.localId === f.sectionLocalId));
        return { ...base, type: "training" as const, name: "", description: "", status: "draft" as const, active: false, sections: trainingSections, fields: trainingFields };
      })()
    : apiConfiguration ? toBuilderTrainingFormConfiguration(apiConfiguration) : undefined;
  const error = registry.error ?? configuration.error;
  const errorCopy = friendlyTrainingFormConfigurationError(error, "load");

  const updateConfigurationDraft = async (builder: FormConfiguration): Promise<FormConfiguration> => {
    if (!id) throw new Error("Configuration ID is unavailable.");
    await ensureUniqueName(builder.name, id);
    let updated = toBuilderTrainingFormConfiguration(await update.mutateAsync({ configurationId: id, payload: toTrainingFormConfigurationPatchCandidate(builder) }));
    if (builder.scope === "global") {
      const persistedConfiguration = await getTrainingFormConfiguration(id);
      if (persistedConfiguration.scope !== "global") {
        throw new Error("The Training configuration API did not persist Global scope. Tenant assignments are not sent for Global configurations; the API must save scope: global through the configuration update.");
      }
      updated = toBuilderTrainingFormConfiguration(persistedConfiguration);
    } else {
      const persistedConfiguration = await getTrainingFormConfiguration(id);
      if (persistedConfiguration.scope !== "selective") {
        throw new Error("The Training configuration API did not persist Selected tenants scope. Tenant assignments were not sent; save the configuration scope before retrying assignments.");
      }
      const savedTenantIds = await persistAssignments(builder.tenantIds);
      if (!sameAssignmentIds(savedTenantIds, builder.tenantIds)) throw new Error("The server did not retain all selected tenant assignments. Retry Save Draft.");
      const verifiedConfiguration = await getTrainingFormConfiguration(id);
      if (verifiedConfiguration.scope !== "selective") throw new Error("The selected tenant scope was not saved. Retry Save Draft.");
      updated = toBuilderTrainingFormConfiguration(verifiedConfiguration);
    }
    return {
      ...updated,
      scope: builder.scope,
      tenantIds: builder.scope === "global" ? [] : [...builder.tenantIds],
      enterpriseIds: builder.scope === "global" ? [] : [...(builder.enterpriseIds ?? [])],
    };
  };

  const save = async (builder: FormConfiguration): Promise<FormConfiguration> => {
    if (assignmentRecovery) throw new Error("Tenant assignments could not be saved. Open the saved configuration to recover.");
    if (!isCreate) return updateConfigurationDraft(builder);
    await ensureUniqueName(builder.name);
    const saved = await create.mutateAsync(toTrainingFormConfigurationCreateCandidate(builder));
    if (builder.scope === "selective" && ((builder.enterpriseIds ?? []).length > 0 || builder.tenantIds.length > 0)) {
      try {
        await saveAssignments.mutateAsync({ configurationId: saved.id, payload: { tenant_ids: builder.tenantIds } });
        const persistedAssignments = await getTrainingFormConfigurationAssignments(saved.id);
        const persistedTenantIds = persistedAssignments.map((assignment) => assignment.tenant_id);
        if (!sameAssignmentIds(persistedTenantIds, builder.tenantIds)) {
          throw new Error("The server did not retain all selected tenant assignments.");
        }
      } catch (reason) {
        const message = friendlyTrainingFormConfigurationError(reason, "assignments");
        setAssignmentRecovery({ id: saved.id, message });
        throw new Error(`Configuration was created, but tenant assignments could not be saved. ${message}`);
      }
    }
    router.replace(`/training-form-configurations/${saved.id}/edit`);
    return toBuilderTrainingFormConfiguration(saved, saved.draft_version);
  };
  const ensureUniqueName = async (name: string, currentConfigurationId?: string): Promise<void> => {
    const latestConfigurations = await configurations.refetch();
    if (latestConfigurations.isError || !latestConfigurations.data) throw new Error(copy.unableToCheckConfigurationName);
    if (hasDuplicateConfigurationName(name, latestConfigurations.data, currentConfigurationId)) throw new Error(copy.duplicateConfigurationName);
  };
  const publishConfiguration = async (builder: FormConfiguration): Promise<FormConfiguration> => {
    if (!id) throw new Error("Save this configuration before publishing it.");
    const normalizedDraft = await updateConfigurationDraft(builder);
    const published = await publish.mutateAsync(id);
    return { ...normalizedDraft, status: published.configuration.status, active: published.configuration.is_active, version: published.version.version };
  };
  const persistAssignments = async (tenantIds: string[]): Promise<readonly string[]> => {
    if (!id) throw new Error("Save this configuration before assigning tenants.");
    await saveAssignments.mutateAsync({ configurationId: id, payload: { tenant_ids: tenantIds } });
    const saved = await getTrainingFormConfigurationAssignments(id);
    const savedTenantIds = saved.map((assignment) => assignment.tenant_id);
    if (!sameAssignmentIds(savedTenantIds, tenantIds)) {
      throw new Error("The Training configuration assignment update completed, but the selected tenants were not returned by the server. Check the tenant selection and retry.");
    }
    return savedTenantIds;
  };
  const runLifecycle = async (action: "activate" | "deactivate" | "retire" | "delete") => {
    if (!id) return;
    if (action === "delete" && !window.confirm("Delete configuration?\n\nThis permanently deletes this draft configuration. This action cannot be undone.")) return;
    if (action === "retire" && !window.confirm(copy.confirmRetire)) return;
    setLifecycleError("");
    setLifecycleSuccess("");
    try {
      if (action === "activate") await activate.mutateAsync(id);
      else if (action === "deactivate") await deactivate.mutateAsync(id);
      else if (action === "retire") await retire.mutateAsync(id);
      else { await remove.mutateAsync(id); router.push("/training-form-configurations"); return; }
      const successMessages = { activate: copy.activateSuccess, deactivate: copy.deactivateSuccess, retire: copy.retireSuccess };
      setLifecycleSuccess(successMessages[action]);
    } catch (reason) { setLifecycleError(friendlyTrainingFormConfigurationError(reason, action)); }
  };

  if (registry.isLoading || (!isCreate && configuration.isLoading)) return <Page><p>{copy.loading}</p></Page>;
  if (error) return <Page><p role="alert">{errorCopy}</p><button type="button" onClick={() => { void registry.refetch(); void configuration.refetch(); }}>{copy.retry}</button></Page>;
  if (!builderConfiguration || registry.data?.length === 0) return <Page><p>{copy.emptyFieldRegistry}</p></Page>;
  const lifecycleActions = apiConfiguration ? new Set(getConfigurationActions({ id: apiConfiguration.id, name: apiConfiguration.name, description: apiConfiguration.description, scope: apiConfiguration.scope, status: apiConfiguration.status, active: apiConfiguration.is_active, currentVersion: apiConfiguration.current_version, updatedAt: apiConfiguration.updated_at, publishedAt: apiConfiguration.published_at })) : new Set();
  return (
    <Page>
      {assignmentRecovery ? <p role="alert">Configuration was created, but assignments were not saved: {assignmentRecovery.message} <Link href={`/training-form-configurations/${assignmentRecovery.id}/edit`}>Open the saved configuration to retry.</Link></p> : null}
      {!isReadOnly ? <div className="mb-4 flex flex-wrap gap-2">
        {lifecycleActions.has("activate") ? <button className="rounded-full border border-[#cfe0d8] px-4 py-2 text-sm font-semibold text-[#1f6a58] transition hover:bg-[#eef6f2] focus:outline-none focus:ring-2 focus:ring-[#1f6a58]" type="button" disabled={activate.isPending} onClick={() => void runLifecycle("activate")}>{copy.activate}</button> : null}
        {lifecycleActions.has("deactivate") ? <button className="rounded-full border border-[#cfe0d8] px-4 py-2 text-sm font-semibold text-[#1f6a58] transition hover:bg-[#eef6f2] focus:outline-none focus:ring-2 focus:ring-[#1f6a58]" type="button" disabled={deactivate.isPending} onClick={() => void runLifecycle("deactivate")}>{copy.deactivate}</button> : null}
        {lifecycleActions.has("retire") ? <button className="rounded-full border border-[#efc7c2] px-4 py-2 text-sm font-semibold text-[#b42318] transition hover:bg-[#fff1ef] focus:outline-none focus:ring-2 focus:ring-[#b42318]" type="button" disabled={retire.isPending} onClick={() => void runLifecycle("retire")}>{copy.retire}</button> : null}
        {lifecycleActions.has("delete") ? <button className="rounded-full border border-[#efc7c2] px-4 py-2 text-sm font-semibold text-[#b42318] transition hover:bg-[#fff1ef] focus:outline-none focus:ring-2 focus:ring-[#b42318]" type="button" disabled={remove.isPending} onClick={() => void runLifecycle("delete")}>{copy.delete}</button> : null}
      </div> : null}
      {!isReadOnly && lifecycleError ? <p role="alert" className="mb-3 rounded-lg border border-[#f0c8c4] bg-[#fff8f7] px-3 py-2 text-sm font-semibold text-[#b42318]">{lifecycleError}</p> : null}
      {!isReadOnly && lifecycleSuccess ? <p role="status" className="mb-3 rounded-lg border border-[#cfe0d8] bg-[#edf3f0] px-3 py-2 text-sm font-semibold text-[#1f6a58]">{lifecycleSuccess}</p> : null}
      <ConfigurationBuilder key={builderConfiguration.id} initialConfiguration={builderConfiguration} coreFieldRegistry={registry.data ?? []} readOnly={isReadOnly} tenantOptions={tenantOptions.data ?? []} assignmentTenantIds={assignments.data?.map((assignment) => assignment.tenant_id)} assignmentEnterpriseIds={(assignments.data ?? []).map((assignment) => assignment.enterprise_id).filter((eid): eid is string => !!eid)} assignmentsLoaded={assignments.isSuccess} isPersisted={!isCreate && Boolean(id)} isLoadingTenants={tenantOptions.isLoading} tenantError={tenantOptions.isError} isLoadingAssignments={assignments.isLoading} assignmentError={assignments.isError} isSaving={create.isPending || update.isPending} isPublishing={publish.isPending} isSavingAssignments={saveAssignments.isPending} onSave={isReadOnly ? undefined : save} onPublish={mode === "edit" && !isReadOnly ? publishConfiguration : undefined} onSaveAssignments={isReadOnly || !id ? undefined : persistAssignments} />
      {apiConfiguration ? <TrainingConfigurationHistoryPanels configuration={apiConfiguration} /> : null}
    </Page>
  );
}

function sameAssignmentIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((tenantId) => right.includes(tenantId));
}

function Page({ children }: { children: React.ReactNode }) { return <div className="mx-auto w-full max-w-[1180px]"><div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h1 className="text-3xl font-bold text-[#06201c]">{copy.title}</h1><Link href="/training-form-configurations" className="inline-flex w-fit items-center rounded-full border border-[#cfe0d8] px-4 py-2 text-sm font-semibold text-[#1f6a58] transition hover:bg-[#eef6f2] focus:outline-none focus:ring-2 focus:ring-[#1f6a58] focus:ring-offset-2">← Back to Training Form Configurations</Link></div>{children}</div>; }
