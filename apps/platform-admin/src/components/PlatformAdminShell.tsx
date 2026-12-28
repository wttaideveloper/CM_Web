"use client";

import { getShellAppOrigin } from "@ihp/auth";
import {
  PlatformAdminLayout,
  platformNavigationGroups,
  type PlatformNavigationItem,
} from "@ihp/platform-layout";
import { getPendingEbooks, PlatformApprovalDataProvider, PlatformEnterpriseReadProvider, usePendingEventApprovalCount, usePendingTrainingApprovalCount } from "@ihp/platform-configuration";
import { getPlatformEnterpriseById } from "@ihp/platform-enterprises";
import { listAdminBlogQueue } from "@ihp/shared";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import PlatformBuilderAuthGate from "@/components/PlatformBuilderAuthGate";
import { getProfileDisplayName, getProfileInitials, getSuperAdminProfile, superAdminProfileQueryKey } from "@/lib/super-admin-profile";
import { usePlatformWorkflowNotifications, workflowNotificationTarget } from "@/components/PlatformWorkflowNotifications";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function getPendingEnterpriseRequestCount(): Promise<number> {
  const response = await fetch("/api/platform-super-admin/tenant-applications?status=under_review", {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Unable to load pending Enterprise requests.");
  const body: unknown = await response.json();
  if (!isRecord(body) || !Array.isArray(body.data)) {
    throw new Error("Tenant Applications returned an invalid pending-request response.");
  }
  const pagination = isRecord(body.pagination) ? body.pagination : null;
  const total = pagination?.total;
  return typeof total === "number" && Number.isFinite(total) && total >= 0
    ? total
    : body.data.length;
}

function getShellRoute(pathname: string) {
  const shellOrigin = getShellAppOrigin();

  return shellOrigin ? new URL(pathname, shellOrigin).toString() : pathname;
}

const platformOwnedNavigationRoutes = new Set([
  "/dashboard",
  "/approval-queue",
  "/tenant-applications",
  "/onboarding-forms",
  "/form-builder-new",
  "/workflow-builder-new",
  "/form-configurations",
  "/training-forms",
  "/training-form-configurations",
  "/blog-forms",
  "/blog-form-builder",
  "/blog-posts",
  "/blog-engagement",
  "/blog-approval-queue",
  "/blog-categories",
  "/blog-governance",
  "/module-settings",
  "/enterprise-types",
  "/categories",
  "/sub-admins",
  "/attributes",
  "/products",
  "/services",
  "/services/bookings",
  "/enterprises",
  "/users",
  "/super-admins",
  "/events",
  "/trainings",
  "/calendar-sync",
  "/integrations",
  "/commerce",
  "/commerce/payment-settings",
  "/commerce/currencies",
  "/commerce/tax",
  "/commerce/transactions",
  "/commerce/refunds",
  "/commerce/settlements",
  "/commerce/invoices",
  "/commerce/reports",
  "/profile",
  "/account-settings",
  "/building-pages",
  "/physician-setup",
  "/physician-applications",
]);

export default function PlatformAdminShell({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <PlatformBuilderAuthGate>
        <PlatformEnterpriseReadProvider enterpriseLoader={getPlatformEnterpriseById}>
          <PlatformApprovalDataProvider>
            <PlatformAdminShellContent>{children}</PlatformAdminShellContent>
          </PlatformApprovalDataProvider>
        </PlatformEnterpriseReadProvider>
      </PlatformBuilderAuthGate>
    </QueryClientProvider>
  );
}

function PlatformAdminShellContent({ children }: { children: ReactNode }) {
  const profileQuery = useQuery({
    queryKey: superAdminProfileQueryKey,
    queryFn: getSuperAdminProfile,
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: true,
  });
  const profile = profileQuery.data ?? null;
  const pathname = usePathname();
  const pendingEventApprovals = usePendingEventApprovalCount();
  const pendingTrainingApprovals = usePendingTrainingApprovalCount();
  const workflowNotifications = usePlatformWorkflowNotifications();
  const pendingBlogApprovals = useQuery({
    queryKey: ["platform", "blog-approval-queue", "pending-count"],
    queryFn: async () => {
      const res = await listAdminBlogQueue({ page: 1, pageSize: 1 });
      return res.pagination.total;
    },
    staleTime: 10_000,
    retry: 1,
    refetchInterval: 30_000,
  });
  const pendingEbookApprovals = useQuery({
    queryKey: ["platform", "ebook-approval-queue", "pending-count"],
    queryFn: async () => {
      const res = await getPendingEbooks(1, 1);
      return res.total;
    },
    staleTime: 10_000,
    retry: 1,
    refetchInterval: 30_000,
  });
  const pendingEnterpriseRequests = useQuery({
    queryKey: ["platform", "tenant-applications", "under-review-count"],
    queryFn: getPendingEnterpriseRequestCount,
    staleTime: 0,
    retry: 1,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const homeHref = useMemo(() => "/dashboard", []);
  const notificationsHref = useMemo(() => "/notifications", []);
  const handleLogout = useCallback(async () => {
    const shellOrigin = getShellAppOrigin();

    try {
      await fetch("/api/platform-super-admin/logout", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
    } finally {
      if (shellOrigin) {
        window.location.assign(new URL("/auth/login", shellOrigin).toString());
      }
    }
  }, []);
  const resolveNavigationHref = useCallback(
    (item: PlatformNavigationItem) =>
      platformOwnedNavigationRoutes.has(item.href) ? item.href : getShellRoute(item.href),
    [],
  );
  const navigationGroups = useMemo(() => {
    const approvalBadge = pendingEventApprovals.data?.pagination.total !== undefined
      && pendingTrainingApprovals.data?.pagination.total !== undefined
      ? pendingEventApprovals.data.pagination.total
        + pendingTrainingApprovals.data.pagination.total
        + (pendingEbookApprovals.data ?? 0)
      : 0;
    return platformNavigationGroups.map((group) => ({
      ...group,
      items: group.items.map((item) => {
        if (item.href === "/approval-queue") {
          return { ...item, badge: approvalBadge > 0 ? String(approvalBadge) : undefined };
        }
        if (item.href === "/blog-approval-queue") {
          const count = pendingBlogApprovals.isError
            ? null
            : pendingBlogApprovals.data ?? 0;
          return { ...item, badge: count !== null && count > 0 ? String(count) : undefined };
        }
        if (item.href === "/tenant-applications") {
          const count = pendingEnterpriseRequests.data ?? 0;
          return { ...item, badge: count > 0 ? (count > 99 ? "99+" : String(count)) : undefined };
        }
        return item;
      }),
    }));
  }, [
    pendingEventApprovals.data,
    pendingTrainingApprovals.data,
    pendingEbookApprovals.data,
    pendingEnterpriseRequests.data,
    pendingBlogApprovals.data,
    pendingBlogApprovals.isError,
  ]);

  return (
    <PlatformAdminLayout
      currentPath={pathname}
      homeHref={homeHref}
      notificationsHref={notificationsHref}
      approvalNotifications={{
        eventCount: pendingEventApprovals.data?.pagination.total ?? null,
        trainingCount: pendingTrainingApprovals.data?.pagination.total ?? null,
        ebookCount: pendingEbookApprovals.data ?? null,
        approvalQueueHref: "/approval-queue",
        enterpriseRequestCount: pendingEnterpriseRequests.data ?? null,
        tenantApplicationsHref: "/tenant-applications",
        blogCount: pendingBlogApprovals.isError ? null : (pendingBlogApprovals.data ?? null),
        blogApprovalQueueHref: "/blog-approval-queue",
      }}
      workflowNotifications={{
        unreadCount: workflowNotifications.unreadCount ?? 0,
        unreadCountError: workflowNotifications.unreadCountError,
        error: workflowNotifications.actionError instanceof Error
          ? workflowNotifications.actionError.message
          : workflowNotifications.error instanceof Error
            ? workflowNotifications.error.message
            : null,
        items: workflowNotifications.items.map((item) => ({
          ...item,
          target: workflowNotificationTarget(item),
        })),
        onRead: (id) => { void workflowNotifications.markRead(id); },
        onMarkAllRead: () => { void workflowNotifications.markAllRead(); },
      }}
      profileHref="/profile"
      onLogout={handleLogout}
      resolveNavigationHref={resolveNavigationHref}
      navigationGroups={navigationGroups}
      profileInitials={getProfileInitials(profile) ?? undefined}
      profileName={getProfileDisplayName(profile)}
      profileEmail={profile?.email ?? null}
    >
      {children}
    </PlatformAdminLayout>
  );
}
