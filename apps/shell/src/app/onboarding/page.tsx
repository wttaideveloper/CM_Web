import { Suspense } from "react";
import { RegistrationTypeSelector } from "@/components/physician-onboarding/RegistrationTypeSelector";

export default function OnboardingSelectorPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-[#f0f5f2]" />}>
      <RegistrationTypeSelector />
    </Suspense>
  );
}
