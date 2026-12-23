"use client";

import { useTranslation } from "react-i18next";
import type { ProviderApplicationIssue } from "@ihp/physician-onboarding/form";
import type {
  CountryExtraField,
  FieldError,
  PhysicianApplication,
  PhysicianApplicationDraftInput,
} from "@ihp/physician-onboarding/types";

const ISSUE_FIELD_LABEL_KEYS: Record<string, string> = {
  profession: "selectProfession",
  country: "selectCountry",
  full_name: "fullName",
  email: "email",
  phone: "phone",
  specialty: "specialty",
  qualification: "qualification",
  years_experience: "yearsExperience",
  bio: "bio",
  linkedin_url: "linkedinUrl",
  registration_authority: "registrationAuthority",
  registration_number: "registrationNumber",
  registration_issued_on: "issuedOn",
  registration_expires_on: "expiresOn",
  license_document_id: "licenseDocument",
  identity_document_id: "identityDocument",
  certification_name: "certName",
  issuing_organization: "issuingOrg",
  certification_issued_on: "issuedOn",
  certification_expires_on: "expiresOn",
  personal_id_type: "personalIdType",
  personal_id_number: "personalIdNumber",
  personal_id_expires_on: "expiresOn",
  personal_id_document_id: "personalIdDocument",
  certificate_document_id: "certDocument",
};

type ComparableDraftField = Exclude<
  keyof PhysicianApplicationDraftInput,
  "personal_id_number"
> &
  keyof PhysicianApplication;

const DRAFT_FIELDS = [
  "profession",
  "country",
  "full_name",
  "email",
  "phone",
  "specialty",
  "qualification",
  "years_experience",
  "bio",
  "linkedin_url",
  "registration_authority",
  "registration_number",
  "registration_issued_on",
  "registration_expires_on",
  "certification_name",
  "issuing_organization",
  "certification_issued_on",
  "certification_expires_on",
  "personal_id_type",
  "personal_id_expires_on",
  "license_document_id",
  "identity_document_id",
  "personal_id_document_id",
  "certificate_document_id",
] as const satisfies readonly ComparableDraftField[];

function getIssueFieldLabel(
  field: string,
  extraFields: CountryExtraField[],
  translate: (key: string) => string,
) {
  if (field.startsWith("extra.")) {
    const key = field.slice("extra.".length);
    return extraFields.find((item) => item.key === key)?.label ?? key;
  }
  const labelKey = ISSUE_FIELD_LABEL_KEYS[field];
  return labelKey ? translate(`applicant.${labelKey}`) : field;
}

function matchesSavedValue(
  field: string,
  draft: PhysicianApplicationDraftInput,
  application: PhysicianApplication,
) {
  field = normalizeServerIssueField(field);
  if (field === "personal_id_number") return !draft.personal_id_number;
  if (field.startsWith("extra.")) {
    const key = field.slice("extra.".length);
    return Object.is(draft.extra?.[key] ?? "", application.extra?.[key] ?? "");
  }
  const draftField = DRAFT_FIELDS.find((key) => key === field);
  return draftField
    ? Object.is(draft[draftField] ?? "", application[draftField] ?? "")
    : true;
}

export function normalizeServerIssueField(field: string): string {
  if (field === "license_document_url") return "license_document_id";
  if (field === "identity_document_url") return "identity_document_id";
  return field;
}

export function IndividualProviderIssueList({
  issues,
  serverMissing,
  extraFields,
  draft,
  application,
}: {
  issues: ProviderApplicationIssue[];
  serverMissing: FieldError[];
  extraFields: CountryExtraField[];
  draft: PhysicianApplicationDraftInput;
  application: PhysicianApplication | null;
}) {
  const { t } = useTranslation("physicianOnboarding");
  const clientIssueFields = new Set(issues.map((issue) => normalizeServerIssueField(issue.field)));
  const serverOnlyItems = application
    ? Array.from(
        new Map(
          serverMissing
        .filter(
          (item) =>
            !clientIssueFields.has(normalizeServerIssueField(item.field)) &&
            matchesSavedValue(normalizeServerIssueField(item.field), draft, application),
        )
        .map((item) => {
          const normalizedField = normalizeServerIssueField(item.field);
          const label = getIssueFieldLabel(
            normalizedField,
            extraFields,
            (key) => t(key),
          );
          return [normalizedField, {
            field: normalizedField,
            text: item.message ? `${label}: ${item.message}` : label,
          }] as const;
        }),
        ).values(),
      )
    : [];
  const checklistItems = [
    ...issues.map((issue) => ({
      field: issue.field,
      text: t(`validation.${issue.reason}`, {
        field: getIssueFieldLabel(
          issue.field,
          extraFields,
          (key) => t(key),
        ),
      }),
    })),
    ...serverOnlyItems,
  ];
  if (checklistItems.length === 0) return null;

  return (
    <section
      className="rounded-2xl border border-[#e1ebe6] bg-white p-5 text-sm shadow-sm"
      aria-labelledby="application-missing-title"
      aria-live="polite"
    >
      <h2
        id="application-missing-title"
        className="font-semibold text-[#06201c]"
      >
        {t("applicant.stillMissing", { count: checklistItems.length })}
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-[#52736a]">
        {checklistItems.map((item, index) => (
          <li key={`${item.field}-${index}`}>
            {item.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
