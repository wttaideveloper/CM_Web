"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ROUTE_PATHS } from "@/routing/route-ownership";

export function RegistrationTypeSelector() {
  const { t } = useTranslation("physicianOnboarding");
  const searchParams = useSearchParams();
  const router = useRouter();
  const recommended =
    searchParams.get("type") === "individual" ||
    searchParams.get("intent") === "provide-services";

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{t("selector.title")}</h1>
        <p className="text-sm text-[#52736a]">{t("selector.subtitle")}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => router.push(ROUTE_PATHS.public.auth.register)}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 text-left shadow-sm transition hover:border-[#9cc9b6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58] sm:p-6"
        >
          <div>
            <h2 className="text-lg font-semibold text-[#06201c]">{t("selector.businessTitle")}</h2>
            <p className="mt-1 text-sm text-[#52736a]">{t("selector.businessDesc")}</p>
          </div>
          <div className="space-y-1">
            <span className="inline-flex w-fit rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]">
              {t("selector.businessCta")}
            </span>
            <p className="text-xs text-[#52736a]">
              {t("selector.businessCtaHelp")}
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => router.push(ROUTE_PATHS.public.individualProviderOnboarding)}
          className={`flex flex-col justify-between gap-4 rounded-2xl p-5 text-left shadow-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58] sm:p-6 ${
            recommended
              ? "border-2 border-[#1f6a58] bg-[#f4faf7]"
              : "border border-[#e1ebe6] bg-white hover:border-[#9cc9b6]"
          }`}
        >
          <div>
            {recommended && (
              <span className="mb-2 inline-block rounded-full bg-[#1f6a58] px-2.5 py-0.5 text-xs font-medium text-white">
                {t("selector.recommended")}
              </span>
            )}
            <h2 className="text-lg font-semibold text-[#06201c]">{t("selector.individualTitle")}</h2>
            <p className="mt-1 text-sm text-[#52736a]">{t("selector.individualDesc")}</p>
          </div>
          <div className="space-y-1">
            <span className="inline-flex w-fit rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546]">
              {t("selector.individualCta")}
            </span>
            <p className="text-xs text-[#52736a]">
              {t("selector.individualCtaHelp")}
            </p>
          </div>
        </button>
      </div>
    </section>
  );
}
