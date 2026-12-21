"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { EnterpriseOnboardingBoundary } from "@ihp/enterprise-runtime";
import AppShell from "@/components/layout/AppShell";
import { buildEnterpriseOnboardingCopy } from "./enterprise-onboarding-copy";

type CurrentEnterpriseGuardProps = {
  children: (enterprise: { enterpriseId: string; enterpriseName: string }) => ReactNode;
};

export default function CurrentEnterpriseGuard({ children }: CurrentEnterpriseGuardProps) {
  const { t } = useTranslation("enterpriseOnboarding");
  return <AppShell><EnterpriseOnboardingBoundary copy={buildEnterpriseOnboardingCopy(t)}>{children}</EnterpriseOnboardingBoundary></AppShell>;
}

/** Builds the Shell-localized copy contract for shared Enterprise onboarding UI. */
export { buildEnterpriseOnboardingCopy } from "./enterprise-onboarding-copy";
