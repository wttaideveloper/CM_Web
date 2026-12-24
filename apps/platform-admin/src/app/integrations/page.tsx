import PlatformAdminShell from "@/components/PlatformAdminShell";
import { PlatformIntegrationsScreen } from "@ihp/platform-marketplace-static";
import PlatformIntegrationReadiness from "@/components/PlatformIntegrationReadiness";
import PlatformMeetingProvidersPanel from "@/components/PlatformMeetingProvidersPanel";

export default function PlatformIntegrationsPage() {
  return (
    <PlatformAdminShell>
      <PlatformIntegrationsScreen>
        <PlatformIntegrationReadiness variant="providers" />
        <PlatformMeetingProvidersPanel />
      </PlatformIntegrationsScreen>
    </PlatformAdminShell>
  );
}
