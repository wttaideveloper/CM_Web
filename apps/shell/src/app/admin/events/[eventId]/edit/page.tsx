"use client";

import { EditEventScreen } from "@ihp/enterprise-events";

import EnterpriseListingManagementGuard from "@/components/enterprise/EnterpriseListingManagementGuard";
import AppShell from "@/components/layout/AppShell";

export default function AdminEditEventPage() {
  return (
    <AppShell>
      <EnterpriseListingManagementGuard redirectTo="/admin/events">
        <EditEventScreen />
      </EnterpriseListingManagementGuard>
    </AppShell>
  );
}
