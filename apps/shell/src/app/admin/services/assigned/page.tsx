"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@ihp/auth";
import { providerServiceCopy } from "@ihp/services";

import AppShell from "@/components/layout/AppShell";

export default function ProviderAssignedServicesPage() {
  const router = useRouter();
  const { authReady } = useAuth();

  useEffect(() => {
    if (authReady) {
      router.replace("/admin/services");
    }
  }, [authReady, router]);

  if (!authReady) {
    return <AppShell><div role="status" className="rounded-2xl border border-[#e1ebe6] bg-white p-6 text-sm text-[#52736a]">{providerServiceCopy.providerAccessChecking}</div></AppShell>;
  }

  return <AppShell><div role="status" className="rounded-2xl border border-[#e1ebe6] bg-white p-6 text-sm text-[#52736a]">{providerServiceCopy.servicesAccessChecking}</div></AppShell>;
}
