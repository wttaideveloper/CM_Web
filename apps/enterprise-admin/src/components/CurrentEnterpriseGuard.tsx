"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { EnterpriseOnboardingBoundary, type EnterpriseOnboardingCopy } from "@ihp/enterprise-runtime";
import type { EnterpriseProfileCompletionReminderCopy } from "@ihp/enterprises";

type CurrentEnterpriseGuardProps = {
  children: (enterprise: { enterpriseId: string; enterpriseName: string }) => ReactNode;
};

export default function CurrentEnterpriseGuard({ children }: CurrentEnterpriseGuardProps) {
  const { t } = useTranslation("enterpriseOnboarding");
  return <EnterpriseOnboardingBoundary copy={buildEnterpriseOnboardingCopy(t)}>{children}</EnterpriseOnboardingBoundary>;
}

/** Builds the Enterprise Admin-localized copy contract for shared onboarding UI. */
export function buildEnterpriseOnboardingCopy(t: (key: string) => string): EnterpriseOnboardingCopy {
  return {
    title: t("title"), description: t("description"), prefillDescription: t("prefillDescription"), shortName: t("shortName"),
    legalName: t("legalName"), email: t("email"), currency: t("currency"), optional: t("optional"), submit: t("submit"),
    submitting: t("submitting"), retry: t("retry"), completed: t("completed"), completedRetry: t("completedRetry"),
    loadingTitle: t("loadingTitle"), loadingDescription: t("loadingDescription"), unavailableTitle: t("unavailableTitle"),
    noEnterprise: t("noEnterprise"), ownerRequired: t("ownerRequired"), tenantInactive: t("tenantInactive"), multiple: t("multiple"),
    deactivated: t("deactivated"),
    currencyLoading: t("currencyLoading"), currencyLoadFailed: t("currencyLoadFailed"), currencyFallback: t("currencyFallback"), currencyRetry: t("currencyRetry"),
    errors: {
      emailUsed: t("errors.emailUsed"), invalid: t("errors.invalid"), unauthorized: t("errors.unauthorized"), unavailable: t("errors.unavailable"), generic: t("errors.generic"),
      ownerRequired: t("errors.ownerRequired"), tenantNotActive: t("errors.tenantNotActive"), multipleEnterprises: t("errors.multipleEnterprises"),
      enterpriseDeactivated: t("errors.enterpriseDeactivated"), invalidCurrency: t("errors.invalidCurrency"),
    },
  };
}

/** Builds the localized optional profile reminder copy for My Enterprise. */
export function buildEnterpriseProfileReminderCopy(t: (key: string) => string): EnterpriseProfileCompletionReminderCopy {
  return {
    title: t("profileReminder.title"),
    description: t("profileReminder.description"),
    missingLabel: t("profileReminder.missingLabel"),
    fieldLabels: {
      description: t("profileReminder.fields.description"),
      phone: t("profileReminder.fields.phone"),
      category: t("profileReminder.fields.category"),
      address: t("profileReminder.fields.address"),
      primaryContactName: t("profileReminder.fields.primaryContactName"),
    },
    edit: t("profileReminder.edit"),
    maybeLater: t("profileReminder.maybeLater"),
  };
}
