"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useEffect, useMemo } from "react";

import { useRegistration } from "@/contexts/RegistrationContext";
import { getSafeShellReturnPath, useAuth } from "@ihp/auth";
import { ROUTE_PATHS } from "@/routing/route-ownership";
import {
  RegistrationLeftPanel,
  RegistrationStepper,
} from "@/components/auth/register/RegistrationPageChrome";
import OwnerDetailsStep from "@/components/auth/register/OwnerDetailsStep";
import VerifyEmailStep from "@/components/auth/register/VerifyEmailStep";
import OrganizationStep from "@/components/auth/register/OrganizationStep";
import PlanStep from "@/components/auth/register/PlanStep";
import DocumentsStep from "@/components/auth/register/DocumentsStep";
import ReviewApplicationStep from "@/components/auth/register/ReviewApplicationStep";
import ApplicationStatusStep from "@/components/auth/register/ApplicationStatusStep";

function AuthRegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = getSafeShellReturnPath(searchParams.get("return_to"));
  const providerSignup =
    searchParams.get("provider_signup") === "individual" &&
    returnTo === ROUTE_PATHS.public.individualProviderOnboarding;
  const loginHref = returnTo
    ? `${ROUTE_PATHS.public.auth.login}?return_to=${encodeURIComponent(returnTo)}`
    : ROUTE_PATHS.public.auth.login;
  const { authenticated, isLoading, membership, userId, user } = useAuth();
  const { currentStep, maxStepReached, goToStep, advanceToStep, updateRegistration } =
    useRegistration();
  const visibleStep = providerSignup
    ? currentStep === 2
      ? 2
      : 1
    : currentStep;
  const visibleMaxStep = providerSignup
    ? visibleStep === 2
      ? 2
      : 1
    : maxStepReached;

  const isGoogleOwnerSignup = searchParams.get("owner_signup") === "google";

  useEffect(() => {
    if (!isGoogleOwnerSignup || isLoading || !authenticated || membership !== null || !userId) {
      return;
    }

    if (providerSignup) {
      router.replace(
        `${ROUTE_PATHS.public.onboarding}?intent=provide-services&type=individual`,
      );
      return;
    }

    updateRegistration({
      socialOwnerSignup: true,
      userId,
      ownerAccountCreated: true,
      emailVerified: true,
      registeredEmail: user?.email ?? "",
      email: user?.email ?? "",
      fullName: user?.fullName ?? "",
      password: "",
      confirmPassword: "",
    });
    advanceToStep(3);
  }, [
    advanceToStep,
    authenticated,
    isGoogleOwnerSignup,
    isLoading,
    membership,
    providerSignup,
    router,
    updateRegistration,
    user?.email,
    user?.fullName,
    userId,
  ]);

  const stepContent = useMemo(() => {
    switch (visibleStep) {
      case 1:
        return (
          <OwnerDetailsStep
            loginHref={loginHref}
            returnTo={returnTo}
            providerSignup={providerSignup}
          />
        );
      case 2:
        return (
          <VerifyEmailStep
            onBack={() => goToStep(1)}
            onVerified={() => {
              updateRegistration({ emailVerified: true });
              if (providerSignup) {
                router.replace(
                  `${ROUTE_PATHS.public.onboarding}?intent=provide-services&type=individual`,
                );
              } else {
                advanceToStep(3);
              }
            }}
          />
        );
      case 3:
        return <OrganizationStep onBack={() => goToStep(2)} onContinue={() => advanceToStep(4)} />;
      case 4:
        return (
          <PlanStep
            onBack={() => goToStep(3)}
            onCompleted={() => {
              advanceToStep(5);
            }}
          />
        );
      case 5:
        return <DocumentsStep onBack={() => goToStep(4)} onContinue={() => advanceToStep(6)} />;
      case 6:
        return <ReviewApplicationStep onBack={() => goToStep(5)} onSubmitted={() => advanceToStep(7)} />;
      case 7:
        return (
          <ApplicationStatusStep
            onBackToDocuments={() => goToStep(5)}
            returnTo={returnTo}
          />
        );
    }
  }, [advanceToStep, goToStep, loginHref, providerSignup, returnTo, router, updateRegistration, visibleStep]);

  return (
    <main className="min-h-screen bg-white text-[#06201c] lg:h-[100svh] lg:overflow-hidden">
      <div className="grid min-h-screen lg:h-full lg:grid-cols-[1.06fr_minmax(0,1fr)]">
        <RegistrationLeftPanel
          loginHref={loginHref}
          providerSignup={providerSignup}
        />

        <section className="flex min-h-screen items-start justify-center px-6 py-8 sm:px-10 lg:h-full lg:min-h-0 lg:items-stretch lg:justify-start lg:overflow-hidden lg:px-8 lg:py-6">
          <div className="flex w-full max-w-[560px] lg:h-full lg:max-w-none">
            <div className="flex h-full w-full flex-col overflow-y-auto overscroll-contain rounded-[26px] border border-[#dfece5] bg-white p-5 shadow-[0_16px_38px_rgba(7,53,45,0.08)] sm:p-6">
              <div className="-mx-5 -mt-5 mb-4 flex justify-end border-b border-[#edf3f0] bg-white px-5 py-3 sm:-mx-6 sm:-mt-6 sm:px-6">
                <Link
                  href={loginHref}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-[#1f6a58] hover:bg-[#f4faf7] hover:underline focus:outline-none focus:ring-2 focus:ring-[#1f6a58]"
                >
                  Already have an account? Sign in
                </Link>
              </div>
              <RegistrationStepper
                currentStep={visibleStep}
                maxStepReached={visibleMaxStep}
                onStepClick={goToStep}
                providerSignup={providerSignup}
              />
              <div className="min-h-0 flex-1">{stepContent}</div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function AuthRegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-white text-sm font-semibold text-[#52736a]">
          Preparing registration...
        </main>
      }
    >
      <AuthRegisterPageContent />
    </Suspense>
  );
}
