"use client";

import PlatformAdminShell from "@/components/PlatformAdminShell";
import { PlatformProductOrdersView } from "@/components/PlatformProductOrdersView";

export default function PlatformProductOrdersPage() {
  return (
    <PlatformAdminShell>
      <PlatformProductOrdersView />
    </PlatformAdminShell>
  );
}
