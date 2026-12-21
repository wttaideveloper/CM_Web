import { PhysicianSetupScreen } from "@/components/physician-onboarding/PhysicianSetupScreen";
import PlatformAdminShell from "@/components/PlatformAdminShell";

export default function PhysicianSetupPage() {
  return (
    <PlatformAdminShell>
      <PhysicianSetupScreen />
    </PlatformAdminShell>
  );
}
