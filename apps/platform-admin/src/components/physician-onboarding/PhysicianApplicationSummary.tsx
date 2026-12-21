"use client";

import { useTranslation } from "react-i18next";
import type { PhysicianApplication } from "@ihp/physician-onboarding/types";

/** Displays the applicant profile and credential details for Platform Admin review. */
export function PhysicianApplicationSummary({
  application,
}: {
  application: PhysicianApplication;
}) {
  const { t } = useTranslation("physicianOnboarding");

  return (
    <>
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 text-sm shadow-sm sm:p-6">
        <h2 className="mb-3 font-semibold">{t("applicant.profileTitle")}</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <SummaryField
            label={t("applicant.selectProfession")}
            value={application.profession}
          />
          <SummaryField
            label={t("applicant.specialty")}
            value={application.specialty}
          />
          <SummaryField
            label={t("applicant.qualification")}
            value={application.qualification}
          />
          <SummaryField
            label={t("applicant.yearsExperience")}
            value={application.years_experience}
          />
        </dl>
      </section>
      <CredentialsSummary application={application} />
    </>
  );
}

function CredentialsSummary({
  application,
}: {
  application: PhysicianApplication;
}) {
  const { t } = useTranslation("physicianOnboarding");
  const extraFields = Object.entries(application.extra ?? {}).flatMap(
    ([key, value]) => {
      if (
        typeof value !== "string" &&
        typeof value !== "number" &&
        typeof value !== "boolean"
      ) {
        return [];
      }
      if (String(value).trim() === "") return [];
      return [[key, String(value)] as const];
    },
  );

  return (
    <section className="space-y-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 text-sm shadow-sm sm:p-6">
      <h2 className="mb-2 font-semibold">{t("review.credentialsTitle")}</h2>
      {application.registration_number ? (
        <div className="space-y-1 text-[#52736a]">
          <p>
            <strong className="text-[#06201c]">
              {application.registration_authority ?? "—"}
            </strong>{" "}
            · {application.registration_number}
          </p>
          <p className="flex flex-wrap items-center gap-1">
            <DateOnly value={application.registration_issued_on} />
            <span aria-hidden="true">→</span>
            <DateOnly value={application.registration_expires_on} />
          </p>
        </div>
      ) : (
        <div className="space-y-1 text-[#52736a]">
          <p>
            <strong className="text-[#06201c]">
              {application.certification_name ?? "—"}
            </strong>{" "}
            · {application.issuing_organization ?? "—"}
          </p>
          <p className="flex flex-wrap items-center gap-1">
            <DateOnly value={application.certification_issued_on} />
            <span aria-hidden="true">→</span>
            <DateOnly value={application.certification_expires_on} />
          </p>
        </div>
      )}
      {application.personal_id_type ||
      application.personal_id_number_masked ||
      application.personal_id_expires_on ? (
        <div className="border-t border-[#e1ebe6] pt-3">
          <h3 className="mb-2 font-semibold">{t("review.personalId")}</h3>
          <dl className="grid gap-3 sm:grid-cols-2">
            <SummaryField
              label={t("applicant.personalIdType")}
              value={application.personal_id_type}
            />
            <SummaryField
              label={t("applicant.personalIdNumber")}
              value={application.personal_id_number_masked}
            />
            <div>
              <dt className="text-xs text-[#52736a]">
                {t("applicant.expiresOn")}
              </dt>
              <dd>
                <DateOnly value={application.personal_id_expires_on} />
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
      {extraFields.length ? (
        <div className="border-t border-[#e1ebe6] pt-3">
          <h3 className="mb-2 font-semibold">
            {t("review.additionalDetails")}
          </h3>
          <dl className="grid gap-3 sm:grid-cols-2">
            {extraFields.map(([key, value]) => (
              <SummaryField
                key={key}
                label={key.replace(/[_-]+/g, " ")}
                value={value}
              />
            ))}
          </dl>
        </div>
      ) : null}
    </section>
  );
}

function SummaryField({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  return (
    <div>
      <dt className="text-xs text-[#52736a]">{label}</dt>
      <dd className="break-words">{value ?? "—"}</dd>
    </div>
  );
}

function DateOnly({ value }: { value?: string | null }) {
  const { i18n } = useTranslation("physicianOnboarding");
  if (!value) return <>—</>;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return <>—</>;

  return (
    <time dateTime={value}>
      {new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
        dateStyle: "medium",
      }).format(date)}
    </time>
  );
}
