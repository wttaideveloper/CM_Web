import type { ReactNode } from "react";
import { OnboardingChrome } from "@/components/physician-onboarding/OnboardingChrome";

export default function OnboardingLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return <OnboardingChrome>{children}</OnboardingChrome>;
}
