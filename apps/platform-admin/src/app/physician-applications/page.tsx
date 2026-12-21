import { PhysicianApplicationsQueue } from "@/components/physician-onboarding/PhysicianApplicationsQueue";
import PlatformAdminShell from "@/components/PlatformAdminShell";

export default function PhysicianApplicationsPage() {
  return (
    <PlatformAdminShell>
      <PhysicianApplicationsQueue />
    </PlatformAdminShell>
  );
}
