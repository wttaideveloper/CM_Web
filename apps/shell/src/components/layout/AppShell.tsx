"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AppFrame } from "@ihp/ui";
import { EnterpriseOnboardingBoundary, isEnterpriseOnboardingExemptRoute, useCurrentEnterprise } from "@ihp/enterprise-runtime";

import AppHeader, { RealtimeAppHeader } from "./AppHeader";
import AppSidebar from "./AppSidebar";
import PlatformAdminShellAdapter from "./PlatformAdminShellAdapter";
import {
  resolveShellLayoutConfig,
  type ShellLayoutAdapter,
} from "./shell-layout.config";
import { buildEnterpriseOnboardingCopy } from "../enterprise/enterprise-onboarding-copy";

export type AppShellVariant = ShellLayoutAdapter;

type AppShellProps = {
  children: React.ReactNode;
  variant?: AppShellVariant;
};

export default function AppShell({ children, variant = "auto" }: AppShellProps) {
  const pathname = usePathname();
  const layout = resolveShellLayoutConfig(pathname, variant);

  if (layout.id === "platform-admin") {
    return <PlatformAdminShellAdapter currentPath={pathname}>{children}</PlatformAdminShellAdapter>;
  }

  if (layout.id === "enterprise-admin" || layout.id === "realtime-enterprise") {
    return <EnterpriseConfiguredAppShell pathname={pathname} layout={layout}>{children}</EnterpriseConfiguredAppShell>;
  }

  return <ConfiguredAppShell pathname={pathname} layout={layout}>{children}</ConfiguredAppShell>;
}

function EnterpriseConfiguredAppShell({
  children,
  pathname,
  layout,
}: {
  children: React.ReactNode;
  pathname: string;
  layout: ReturnType<typeof resolveShellLayoutConfig>;
}) {
  const { t } = useTranslation("enterpriseOnboarding");
  const { currentEnterprise } = useCurrentEnterprise();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const enterpriseReady = Boolean(currentEnterprise);
  const Header = layout.header.realtime ? RealtimeAppHeader : AppHeader;
  const profileRoute = isEnterpriseOnboardingExemptRoute(pathname);
  const content = profileRoute
    ? children
    : <EnterpriseOnboardingBoundary copy={buildEnterpriseOnboardingCopy(t)}>{() => children}</EnterpriseOnboardingBoundary>;

  return (
    <AppFrame
      sidebar={enterpriseReady ? <AppSidebar layout={layout} pathname={pathname} mobileOpen={mobileSidebarOpen} onClose={() => setMobileSidebarOpen(false)} /> : null}
      sidebarVisible={enterpriseReady}
      header={<Header header={layout.header} onMenuClick={() => setMobileSidebarOpen((current) => !current)} restrictEnterpriseActions={!enterpriseReady} />}
    >
      {content}
    </AppFrame>
  );
}

function ConfiguredAppShell({
  children,
  pathname,
  layout,
}: {
  children: React.ReactNode;
  pathname: string;
  layout: ReturnType<typeof resolveShellLayoutConfig>;
}) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const Header = layout.header.realtime ? RealtimeAppHeader : AppHeader;

  return (
    <AppFrame
      sidebar={(
        <AppSidebar
          layout={layout}
          pathname={pathname}
          mobileOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
        />
      )}
      header={<Header header={layout.header} onMenuClick={() => setMobileSidebarOpen((current) => !current)} />}
    >
      {children}
    </AppFrame>
  );
}

export function PlatformAdminShell({ children }: { children: React.ReactNode }) {
  return <AppShell variant="platform">{children}</AppShell>;
}

export function EnterpriseAdminShell({ children }: { children: React.ReactNode }) {
  return <AppShell variant="enterprise">{children}</AppShell>;
}

export function RealtimeCompatibilityShell({ children }: { children: React.ReactNode }) {
  return <AppShell variant="realtime">{children}</AppShell>;
}
