"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { usePlatformTenants } from "@ihp/platform-enterprises";
import type { PhysicianApplication } from "@ihp/physician-onboarding/types";
import {
  physicianQueryKeys,
  PhysicianServiceError,
  platformAdminPhysicianService,
} from "@ihp/physician-onboarding/service";
import SearchableSelectField from "../SearchableSelectField";

const IDENTITY_TENANT_UUID =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

type PortalAccessResultStatus =
  | NonNullable<PhysicianApplication["portal_access"]>
  | "unknown";

/** Maps the backend's resulting access state to honest feedback for the admin. */
export function getPortalAccessResultMessage(
  status: PortalAccessResultStatus,
): { key: string; isError: boolean } {
  if (status === "failed") {
    return { key: "portalAccess.provisioningFailed", isError: true };
  }
  return {
    key: `portalAccess.result.${status}`,
    isError: false,
  };
}

/** Allows Platform Admins to inspect and recover approved-provider portal access. */
export function ProviderPortalAccessPanel({
  application,
}: {
  application: PhysicianApplication;
}) {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();
  const [identityTenantId, setIdentityTenantId] = useState("");
  const [selectedIdentityTenantId, setSelectedIdentityTenantId] = useState("");
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const tenantsQuery = usePlatformTenants();

  const updateApplication = (updated: PhysicianApplication) => {
    queryClient.setQueryData(
      physicianQueryKeys.applicationDetail(application.id),
      updated,
    );
    void queryClient.invalidateQueries({
      queryKey: ["physician-applications"],
    });
    const result = getPortalAccessResultMessage(
      updated.portal_access ?? "unknown",
    );
    if (result.isError) {
      setNotice(null);
      setError(t(result.key));
      return;
    }
    setError(null);
    setNotice(t(result.key));
  };
  const showMutationError = (reason: unknown) => {
    setNotice(null);
    setError(
      reason instanceof PhysicianServiceError
        ? reason.message
        : t("portalAccess.requestFailed"),
    );
  };

  const retryMutation = useMutation({
    mutationFn: () =>
      platformAdminPhysicianService.retryPortalAccess(application.id),
    onSuccess: updateApplication,
    onError: showMutationError,
  });
  const linkMutation = useMutation({
    mutationFn: (tenantId: string) =>
      platformAdminPhysicianService.linkPortalAccess(application.id, tenantId),
    onSuccess: (updated) => {
      setShowLinkForm(false);
      setIdentityTenantId("");
      setSelectedIdentityTenantId("");
      updateApplication(updated);
    },
    onError: showMutationError,
  });

  if (application.status !== "approved") return null;

  const portalAccess = application.portal_access ?? "unknown";
  const canRecover =
    portalAccess === "not_set_up" || portalAccess === "failed";
  const isPending = retryMutation.isPending || linkMutation.isPending;
  const submitLink = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const tenantId = tenantsQuery.isError
      ? identityTenantId.trim()
      : selectedIdentityTenantId.trim();
    const selectedTenantExists =
      tenantsQuery.isError ||
      Boolean(tenantsQuery.data?.items.some((tenant) => tenant.id === tenantId));
    if (!IDENTITY_TENANT_UUID.test(tenantId) || !selectedTenantExists) {
      setError(t("portalAccess.invalidTenantId"));
      setNotice(null);
      return;
    }
    setError(null);
    setNotice(null);
    linkMutation.mutate(tenantId);
  };

  return (
    <section className="space-y-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-[#06201c]">
            {t("portalAccess.title")}
          </h2>
          <p className="mt-1 text-xs text-[#52736a]">
            {t("portalAccess.description")}
          </p>
        </div>
        <span className="rounded-full bg-[#f4f8f6] px-3 py-1 text-xs font-semibold text-[#52736a]">
          {t(`portalAccess.states.${portalAccess}`)}
        </span>
      </div>
      {application.portal_access_error ? (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <span className="font-semibold">{t("portalAccess.accessError")}: </span>
          {application.portal_access_error}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}
      {canRecover ? (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setError(null);
              setNotice(null);
              retryMutation.mutate();
            }}
            className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
          >
            {retryMutation.isPending
              ? t("portalAccess.retrying")
              : t("portalAccess.retry")}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setShowLinkForm((visible) => !visible);
              setError(null);
              setNotice(null);
            }}
            className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
          >
            {t("portalAccess.link")}
          </button>
        </div>
      ) : null}
      {showLinkForm && canRecover ? (
        <form onSubmit={submitLink} className="space-y-3 rounded-xl bg-[#f8fbf9] p-4">
          <h3 className="text-sm font-semibold text-[#06201c]">
            {t("portalAccess.linkTitle")}
          </h3>
          {tenantsQuery.isError ? (
            <label
              htmlFor={`identity-tenant-id-${application.id}`}
              className="block text-xs font-medium text-[#52736a]"
            >
              {t("portalAccess.identityTenantId")}
              <input
                id={`identity-tenant-id-${application.id}`}
                autoComplete="off"
                inputMode="text"
                value={identityTenantId}
                onChange={(event) => setIdentityTenantId(event.target.value)}
                placeholder={t("portalAccess.identityTenantIdPlaceholder")}
                disabled={isPending}
                className="mt-1 w-full rounded-xl border border-[#d8e4df] bg-white px-3 py-2 font-mono text-sm text-[#06201c]"
              />
              <span role="alert" className="mt-1 block text-xs text-amber-800">
                {t("portalAccess.tenantsLoadFailed")}
              </span>
            </label>
          ) : (
            <div>
              <label
                htmlFor={`identity-tenant-select-${application.id}`}
                className="block text-xs font-medium text-[#52736a]"
              >
                {t("portalAccess.identityOrganization")}
              </label>
              <SearchableSelectField
                id={`identity-tenant-select-${application.id}`}
                value={selectedIdentityTenantId}
                options={(tenantsQuery.data?.items ?? []).map((tenant) => ({
                  value: tenant.id,
                  label: `${tenant.name} (${tenant.slug})`,
                  keywords: [tenant.slug, tenant.id],
                }))}
                onChange={setSelectedIdentityTenantId}
                placeholder={
                  tenantsQuery.isLoading
                    ? t("portalAccess.tenantsLoading")
                    : t("portalAccess.identityOrganizationPlaceholder")
                }
                disabled={isPending || tenantsQuery.isLoading || tenantsQuery.data?.items.length === 0}
                ariaLabel={t("portalAccess.identityOrganization")}
              />
              <p className="mt-1 text-xs text-[#52736a]">
                {t("portalAccess.organizationSelectionHelp")}
              </p>
              {tenantsQuery.isLoading ? (
                <p role="status" className="mt-1 text-xs text-[#52736a]">
                  {t("portalAccess.tenantsLoading")}
                </p>
              ) : null}
              {tenantsQuery.data?.items.length === 0 ? (
                <p role="status" className="mt-1 text-xs text-[#52736a]">
                  {t("portalAccess.noIdentityOrganizations")}
                </p>
              ) : null}
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={
                isPending ||
                (tenantsQuery.isError
                  ? !identityTenantId.trim()
                  : !selectedIdentityTenantId.trim() ||
                    tenantsQuery.isLoading ||
                    tenantsQuery.data?.items.length === 0)
              }
              className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
            >
              {linkMutation.isPending
                ? t("portalAccess.linking")
                : t("portalAccess.linkSubmit")}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setShowLinkForm(false);
                setIdentityTenantId("");
                setSelectedIdentityTenantId("");
                setError(null);
              }}
              className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c]"
            >
              {t("portalAccess.linkCancel")}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
