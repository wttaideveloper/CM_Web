"use client";

import { CreateEventScreen } from "@ihp/enterprise-events";

import EnterpriseListingManagementGuard from "@/components/enterprise/EnterpriseListingManagementGuard";
import AppShell from "@/components/layout/AppShell";

export default function AdminCreateEventPage() {
  return (
    <AppShell>
      <EnterpriseListingManagementGuard redirectTo="/admin/events">
        <CreateEventScreen />
      </EnterpriseListingManagementGuard>
    </AppShell>
  );
}
