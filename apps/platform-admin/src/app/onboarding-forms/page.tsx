import PlatformAdminShell from "@/components/PlatformAdminShell";
import { OnboardingFormsScreen } from "@ihp/onboarding-forms";

export default function PlatformOnboardingFormsPage() {
  return (
    <PlatformAdminShell>
      <OnboardingFormsScreen apiBaseUrl="/api/platform-super-admin/onboarding-forms" />
    </PlatformAdminShell>
  );
}
