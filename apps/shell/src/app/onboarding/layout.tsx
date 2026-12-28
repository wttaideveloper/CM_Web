import { Suspense, type ReactNode } from "react";
import { OnboardingChrome } from "@/components/physician-onboarding/OnboardingChrome";

export default function OnboardingLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f6faf8]" />}>
      <OnboardingChrome>{children}</OnboardingChrome>
    </Suspense>
  );
}
