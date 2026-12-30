import PlatformAdminShell from "@/components/PlatformAdminShell";
import { OnboardingFormEditScreen } from "@ihp/onboarding-forms";

export default function PlatformOnboardingFormEditPage() {
  return (
    <PlatformAdminShell>
      <OnboardingFormEditScreen apiBaseUrl="/api/platform-super-admin/onboarding-forms" />
    </PlatformAdminShell>
  );
}
