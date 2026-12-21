"use client";

import React, { type ReactNode } from "react";

import { resolveEnterprisePortalRole, useAuth } from "@ihp/auth";

import EnterpriseSetupScreen, { type EnterpriseSetupCopy } from "./EnterpriseSetupScreen";
import { useCurrentEnterprise } from "./CurrentEnterpriseContext";
import { enterpriseOnboardingErrorKind } from "./enterprise-onboarding.service";

/** Localized status copy used while the authenticated Enterprise is unavailable. */
export type EnterpriseOnboardingCopy = EnterpriseSetupCopy & {
  loadingTitle: string;
  loadingDescription: string;
  unavailableTitle: string;
  noEnterprise: string;
  ownerRequired: string;
  tenantInactive: string;
  multiple: string;
  deactivated: string;
  retry: string;
};

type EnterpriseOnboardingBoundaryProps = {
  children: (enterprise: { enterpriseId: string; enterpriseName: string }) => ReactNode;
  copy: EnterpriseOnboardingCopy;
};

/** Gates existing Enterprise routes on the authoritative onboarding state. */
export function EnterpriseOnboardingBoundary({ children, copy }: EnterpriseOnboardingBoundaryProps) {
  const { membership } = useAuth();
  const {
    currentEnterprise,
    enterpriseError,
    enterpriseId,
    enterpriseResolutionError,
    enterpriseSetupState,
    isLoadingEnterprise,
    refreshCurrentEnterprise,
  } = useCurrentEnterprise();

  if (isLoadingEnterprise) {
    return <StatusCard title={copy.loadingTitle} message={copy.loadingDescription} />;
  }

  if (!enterpriseId || !currentEnterprise) {
    if (enterpriseSetupState?.state === "setup_required" && enterpriseSetupState.setup_allowed) {
      const isOwner = resolveEnterprisePortalRole(membership?.tenantRole) === "owner";
      if (isOwner) return <EnterpriseSetupScreen prefill={enterpriseSetupState.prefill} copy={copy} />;
      return <StatusCard title={copy.unavailableTitle} message={copy.ownerRequired} />;
    }

    const errorKind = enterpriseOnboardingErrorKind(enterpriseResolutionError);
    const errorKey = errorKind === "email_used" ? "emailUsed" : errorKind;
    const message = enterpriseSetupState?.state === "tenant_not_active"
      ? copy.tenantInactive
      : enterpriseSetupState?.state === "multiple"
        ? copy.multiple
        : enterpriseSetupState?.state === "deactivated"
          ? copy.deactivated
          : enterpriseResolutionError
            ? copy.errors[errorKey]
            : enterpriseError ?? copy.noEnterprise;
    return <StatusCard title={copy.unavailableTitle} message={message} onRetry={enterpriseResolutionError ? () => void refreshCurrentEnterprise() : undefined} retryLabel={copy.retry} />;
  }

  const enterpriseName = currentEnterprise.business_legal_name || currentEnterprise.business_short_name || currentEnterprise.name || "Unnamed Enterprise";
  return children({ enterpriseId, enterpriseName });
}

function StatusCard({ title, message, onRetry, retryLabel }: { title: string; message: string; onRetry?: () => void; retryLabel?: string }) {
  return <section className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm"><p className="text-base font-bold text-[#06201c]">{title}</p><p className="mt-2 text-sm text-[#52736a]">{message}</p>{onRetry && retryLabel ? <button type="button" onClick={onRetry} className="mt-4 rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58]">{retryLabel}</button> : null}</section>;
}
