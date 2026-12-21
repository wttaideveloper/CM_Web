"use client";

import { getEnterpriseAdminAppOrigin } from "@ihp/auth";
import type { PhysicianApplication } from "@ihp/physician-onboarding/types";
import { useTranslation } from "react-i18next";

/** Shows the applicant-safe state of Enterprise Admin portal provisioning. */
export function ProviderPortalAccessStatus({
  application,
}: {
  application: PhysicianApplication;
}) {
  const { t } = useTranslation("physicianOnboarding");
  if (application.status !== "approved") return null;

  const state = application.portal_access ?? "unknown";
  const enterpriseAdminOrigin = getEnterpriseAdminAppOrigin();
  const enterpriseAdminUrl = enterpriseAdminOrigin
    ? new URL("/admin/services/create", enterpriseAdminOrigin).toString()
    : null;

  return (
    <section
      role="status"
      className="space-y-2 rounded-2xl border border-[#d8e4df] bg-[#f4f8f6] p-4 text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-[#06201c]">{t("portalAccess.title")}</h2>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#52736a]">
          {t(`portalAccess.states.${state}`)}
        </span>
      </div>
      <p className="text-[#52736a]">
        {state === "unknown"
          ? t("portalAccess.applicant.not_set_up")
          : t(`portalAccess.applicant.${state}`)}
      </p>
      {state === "active" && enterpriseAdminUrl ? (
        <a
          href={enterpriseAdminUrl}
          className="inline-flex rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546]"
        >
          {t("portalAccess.openEnterpriseAdmin")}
        </a>
      ) : null}
    </section>
  );
}
