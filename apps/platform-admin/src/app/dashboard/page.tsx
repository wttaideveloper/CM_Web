import type { Metadata } from "next";

import PlatformAdminShell from "@/components/PlatformAdminShell";

import { PlatformDashboardClient } from "./PlatformDashboardClient";

export const metadata: Metadata = {
  alternates: {
    canonical: "/dashboard",
  },
};

export default function PlatformDashboardPage() {
  return (
    <PlatformAdminShell>
      <PlatformDashboardClient />
    </PlatformAdminShell>
  );
}
