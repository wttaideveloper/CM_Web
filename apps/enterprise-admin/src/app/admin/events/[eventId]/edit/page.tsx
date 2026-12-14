"use client";

import { EditEventScreen } from "@ihp/enterprise-events";

import EnterpriseListingManagementGuard from "@/components/EnterpriseListingManagementGuard";

/** Renders the Event editor, with tenant ownership enforced by the backend. */
export default function EnterpriseEventEditPage() {
  return <EnterpriseListingManagementGuard redirectTo="/admin/events"><EditEventScreen /></EnterpriseListingManagementGuard>;
}
