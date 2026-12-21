"use client";

import { useCallback, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";

import { useAuth } from "@ihp/auth";
import { EnterpriseOnboardingBoundary, isEnterpriseOnboardingExemptRoute, useCurrentEnterprise } from "@ihp/enterprise-runtime";
import { EnterpriseAdminLayout } from "@ihp/enterprise-layout";
import { updatePresenceStatus } from "@ihp/messaging";
import { getShellRoute } from "@/lib/shell-route";

import EnterpriseRealtimeRouteProviders from "@/providers/EnterpriseRealtimeRouteProviders";
import {
  useEnterpriseWorkflowNotificationRealtimeBridge,
  useEnterpriseWorkflowNotifications,
} from "@/realtime/enterprise-workflow-notifications";
import { buildEnterpriseOnboardingCopy } from "./CurrentEnterpriseGuard";

function EnterpriseAdminShellContent({ children }: { children: ReactNode }) {
  const { logout, user } = useAuth();
  const pathname = usePathname();
  const { currentEnterprise } = useCurrentEnterprise();
  const { t } = useTranslation("enterpriseOnboarding");
  const workflow = useEnterpriseWorkflowNotifications();
  useEnterpriseWorkflowNotificationRealtimeBridge();

  const handleLogout = useCallback(async () => {
    try {
      if (process.env.NODE_ENV !== "production") {
        console.log("[Web presence] publish", {
          status: "offline",
          reason: "logout",
        });
      }
      await updatePresenceStatus("offline").catch(() => undefined);
      const logoutUrl = await logout();
      window.location.assign(logoutUrl);
    } catch {
      // Preserve the protected screen if the existing Web Auth logout request fails.
    }
  }, [logout]);

  const layout = (
    <EnterpriseAdminLayout
      profileHref="/admin/profile"
      enterpriseReady={Boolean(currentEnterprise)}
      notificationsHref="/admin/notifications"
      messagesHref="/admin/messages"
      workflowNotifications={{ items: workflow.items, unreadCount: workflow.unreadCount, error: workflow.error ?? workflow.readError ?? workflow.readAllError, onRead: workflow.markRead, onMarkAllRead: workflow.markAllRead }}
      user={{ fullName: user?.fullName, email: user?.email, tenantRole: user?.membership?.tenantRole ?? user?.roles?.tenantRole ?? null }}
      onNotificationNavigate={(target) =>
        window.location.assign(
          target === "/onboarding/individual"
            ? getShellRoute(target)
            : target,
        )
      }
      onLogout={handleLogout}
    >
      {isEnterpriseOnboardingExemptRoute(pathname)
        ? children
        : <EnterpriseOnboardingBoundary copy={buildEnterpriseOnboardingCopy(t)}>{() => children}</EnterpriseOnboardingBoundary>}
    </EnterpriseAdminLayout>
  );

  return layout;
}

export default function EnterpriseAdminShell({ children }: { children: ReactNode }) {
  return <EnterpriseRealtimeRouteProviders><EnterpriseAdminShellContent>{children}</EnterpriseAdminShellContent></EnterpriseRealtimeRouteProviders>;
}
