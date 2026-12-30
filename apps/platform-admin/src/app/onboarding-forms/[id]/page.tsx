import PlatformAdminShell from "@/components/PlatformAdminShell";
import { OnboardingFormViewScreen } from "@ihp/onboarding-forms";

export default function PlatformOnboardingFormViewPage() {
  return (
    <PlatformAdminShell>
      <OnboardingFormViewScreen apiBaseUrl="/api/platform-super-admin/onboarding-forms" />
    </PlatformAdminShell>
  );
}
