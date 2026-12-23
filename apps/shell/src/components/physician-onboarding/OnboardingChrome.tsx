"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ROUTE_PATHS } from "@/routing/route-ownership";

/** Branded Invigorate Health header and padded container for onboarding routes. */
export function OnboardingChrome({ children }: { children: ReactNode }) {
  const { t } = useTranslation("physicianOnboarding");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isIndividual = pathname.startsWith(
    ROUTE_PATHS.public.individualProviderOnboarding,
  );
  const isIndividualProviderIntent =
    searchParams.get("type") === "individual" ||
    searchParams.get("intent") === "provide-services";
  const signInHref = isIndividualProviderIntent
    ? `${ROUTE_PATHS.public.auth.login}?return_to=${encodeURIComponent(ROUTE_PATHS.public.individualProviderOnboarding)}`
    : ROUTE_PATHS.public.auth.login;

  return (
    <div className="min-h-screen bg-[#f6faf8] text-[#06201c]">
      <header className="border-b border-[#175546] bg-[#1f6a58] text-white shadow-sm">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href={ROUTE_PATHS.public.onboarding}
            className="flex items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white/10">
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                viewBox="0 0 32 32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M25 7C15.2 7.9 8.3 13.6 7.6 23.7C15.7 24.2 23.1 18.8 25 7Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M8.5 22.8C12 19.4 15.4 17.5 20 16.6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span>
              <span className="block text-base font-bold leading-tight tracking-tight">
                {t("chrome.brandName")}
              </span>
              <span className="block text-xs text-white/80">
                {t("chrome.individualPortal")}
              </span>
            </span>
          </Link>

          <Link
            href={
              isIndividual
                ? ROUTE_PATHS.public.onboarding
                : signInHref
            }
            className="rounded-xl border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {isIndividual
              ? t("chrome.switchToSelector")
              : t("chrome.signIn")}
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
