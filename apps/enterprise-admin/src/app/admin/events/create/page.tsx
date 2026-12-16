"use client";

import { CreateEventScreen } from "@ihp/enterprise-events";

import EnterpriseListingManagementGuard from "@/components/EnterpriseListingManagementGuard";

/** Renders the Event editor, which explains any backend-required Enterprise dependency in context. */
export default function CreateEnterpriseEventPage() {
  return <EnterpriseListingManagementGuard redirectTo="/admin/events"><CreateEventScreen /></EnterpriseListingManagementGuard>;
}
