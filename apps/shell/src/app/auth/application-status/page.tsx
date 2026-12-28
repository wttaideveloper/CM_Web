"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@ihp/auth";
import { useRegistration } from "@/contexts/RegistrationContext";
import { getMyTenantApplication, RegistrationApiError } from "@/services/registration-ui.service";
import ApplicationStatusStep from "@/components/auth/register/ApplicationStatusStep";
import { OnboardingChrome } from "@/components/physician-onboarding/OnboardingChrome";

export default function ApplicationStatusPage() {
  const router = useRouter();
  const { authenticated, isLoading, userId } = useAuth();
  const { updateRegistration } = useRegistration();
  const [loading, setLoading] = useState(true);
  const [applicationFound, setApplicationFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading || authenticated) return;
    router.replace(`/auth/login?return_to=${encodeURIComponent("/auth/application-status")}`);
  }, [authenticated, isLoading, router]);

  useEffect(() => {
    if (!authenticated) return;
    void getMyTenantApplication().then((application) => { updateRegistration({ userId: userId ?? "", tenantApplication: application }); setApplicationFound(true); }).catch((reason) => {
      const missing = reason instanceof RegistrationApiError && (reason.status === 404 || reason.message.toLowerCase().includes("does not exist"));
      setError(missing ? "No tenant application was found for this account." : reason instanceof Error ? reason.message : "Unable to load application status.");
    }).finally(() => setLoading(false));
  }, [authenticated, updateRegistration, userId]);

  if (isLoading || (!authenticated && !error)) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#f6faf8]" />}>
        <OnboardingChrome>
          <div className="flex min-h-[50vh] items-center justify-center text-sm text-[#52736a]">Preparing application status…</div>
        </OnboardingChrome>
      </Suspense>
    );
  }
  if (!authenticated) return null;
  if (loading) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#f6faf8]" />}>
        <OnboardingChrome>
          <div className="flex min-h-[50vh] items-center justify-center text-sm text-[#52736a]">Loading application status…</div>
        </OnboardingChrome>
      </Suspense>
    );
  }
  if (!applicationFound) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#f6faf8]" />}>
        <OnboardingChrome>
          <div className="mx-auto flex max-w-lg flex-col items-center justify-center gap-4 rounded-2xl border border-[#e1ebe6] bg-white p-6 text-center shadow-sm">
            <h1 className="text-2xl font-bold text-[#06201c]">Application status</h1>
            <p className="text-sm text-[#52736a]">{error}</p>
            <div className="flex gap-3">
              <Link href="/auth/register" className="rounded-xl bg-[#1f6a58] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#175546]">Start application</Link>
              <Link href="/auth/login" className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2.5 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]">Return to sign in</Link>
            </div>
          </div>
        </OnboardingChrome>
      </Suspense>
    );
  }
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f6faf8]" />}>
      <OnboardingChrome>
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm">
          <ApplicationStatusStep onBackToDocuments={() => router.push("/auth/register")} />
        </div>
      </OnboardingChrome>
    </Suspense>
  );
}
