import PlatformAdminShell from "@/components/PlatformAdminShell";
import { OnboardingFormCreateScreen } from "@ihp/onboarding-forms";

export default function PlatformOnboardingFormCreatePage() {
  return (
    <PlatformAdminShell>
      <OnboardingFormCreateScreen apiBaseUrl="/api/platform-super-admin/onboarding-forms" />
    </PlatformAdminShell>
  );
}
