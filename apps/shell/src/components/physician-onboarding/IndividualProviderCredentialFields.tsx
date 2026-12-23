"use client";

import { useTranslation } from "react-i18next";
import type {
  CountryRule,
  PhysicianApplicationDraftInput,
  ProfessionConfig,
} from "@ihp/physician-onboarding/types";
import type { IndividualProviderUploadControl } from "./IndividualProviderFields.types";

const inputClass =
  "w-full rounded-xl border border-[#e1ebe6] bg-white px-3 py-2 text-sm text-[#06201c] disabled:bg-[#f4f8f6]";

/** Props for the profession-specific credential fields. */
interface IndividualProviderCredentialFieldsProps {
  form: PhysicianApplicationDraftInput;
  locked: boolean;
  profession: ProfessionConfig;
  country: CountryRule;
  requiresIdentityDocument: boolean;
  onPatch: (value: Partial<PhysicianApplicationDraftInput>) => void;
  uploadControl: IndividualProviderUploadControl;
}

/** Renders Track A or Track B credential fields and country-required documents. */
export function IndividualProviderCredentialFields({
  form,
  locked,
  profession,
  country,
  requiresIdentityDocument,
  onPatch,
  uploadControl,
}: IndividualProviderCredentialFieldsProps) {
  const { t } = useTranslation("physicianOnboarding");

  return (
    <section className="space-y-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="font-semibold">
        {profession.requires_credentials
          ? t("applicant.trackATitle")
          : t("applicant.trackBTitle")}
      </h2>
      {profession.requires_credentials ? (
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-xs">
            {country.authority_label} <span aria-hidden="true">*</span>
            <input
              required
              disabled={locked}
              placeholder={t("applicant.placeholders.registrationAuthority")}
              value={form.registration_authority ?? ""}
              onChange={(event) =>
                onPatch({ registration_authority: event.target.value })
              }
              className={inputClass}
            />
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("applicant.help.registrationAuthority")}
            </span>
          </label>
          <label className="text-xs">
            {country.number_label} <span aria-hidden="true">*</span>
            <input
              required
              disabled={locked}
              placeholder={t("applicant.placeholders.registrationNumber")}
              value={form.registration_number ?? ""}
              pattern={country.number_pattern ?? undefined}
              onChange={(event) =>
                onPatch({ registration_number: event.target.value })
              }
              className={inputClass}
            />
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("applicant.help.registrationNumber")}
            </span>
          </label>
          <label className="text-xs">
            {t("applicant.issuedOn")}
            <input
              type="date"
              disabled={locked}
              value={form.registration_issued_on ?? ""}
              onChange={(event) =>
                onPatch({
                  registration_issued_on: event.target.value || null,
                })
              }
              className={inputClass}
            />
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("applicant.help.issuedOn")}
            </span>
          </label>
          {country.requires_expiry ? (
            <label className="text-xs">
              {t("applicant.expiresOn")} <span aria-hidden="true">*</span>
              <input
                type="date"
                required
                disabled={locked}
                value={form.registration_expires_on ?? ""}
                onChange={(event) =>
                  onPatch({
                    registration_expires_on: event.target.value || null,
                  })
                }
                className={inputClass}
              />
              <span className="mt-1 block text-xs text-[#52736a]">
                {t("applicant.help.expiresOn")}
              </span>
            </label>
          ) : null}
          {country.extra_fields.map((field) => (
            <label key={field.key} className="text-xs md:col-span-2">
              {field.label} (
              {field.required ? t("common.required") : t("common.optional")})
              <input
                required={field.required}
                disabled={locked}
                placeholder={t("applicant.placeholders.extraField", {
                  label: field.label,
                })}
                value={String(form.extra?.[field.key] ?? "")}
                onChange={(event) =>
                  onPatch({
                    extra: {
                      ...(form.extra ?? {}),
                      [field.key]: event.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </label>
          ))}
          {country.requires_license_document
            ? uploadControl(
                "license-document",
                t("applicant.licenseDocument"),
                "license",
                form.license_document_id,
                true,
              )
            : null}
          {requiresIdentityDocument
            ? uploadControl(
                "identity-document",
                t("applicant.identityDocument"),
                "identity",
                form.identity_document_id,
                true,
              )
            : null}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-xs">
            {t("applicant.certName")} <span aria-hidden="true">*</span>
            <input
              required
              disabled={locked}
              placeholder={t("applicant.placeholders.certName")}
              value={form.certification_name ?? ""}
              onChange={(event) =>
                onPatch({ certification_name: event.target.value })
              }
              className={inputClass}
            />
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("applicant.help.certName")}
            </span>
          </label>
          <label className="text-xs">
            {t("applicant.issuingOrg")} <span aria-hidden="true">*</span>
            <input
              required
              disabled={locked}
              placeholder={t("applicant.placeholders.issuingOrg")}
              value={form.issuing_organization ?? ""}
              onChange={(event) =>
                onPatch({ issuing_organization: event.target.value })
              }
              className={inputClass}
            />
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("applicant.help.issuingOrg")}
            </span>
          </label>
          <label className="text-xs">
            {t("applicant.issuedOn")} <span aria-hidden="true">*</span>
            <input
              type="date"
              required
              disabled={locked}
              value={form.certification_issued_on ?? ""}
              onChange={(event) =>
                onPatch({
                  certification_issued_on: event.target.value || null,
                })
              }
              className={inputClass}
            />
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("applicant.help.issuedOn")}
            </span>
          </label>
          <label className="text-xs">
            {t("applicant.expiresOn")}
            <input
              type="date"
              disabled={locked}
              value={form.certification_expires_on ?? ""}
              onChange={(event) =>
                onPatch({
                  certification_expires_on: event.target.value || null,
                })
              }
              className={inputClass}
            />
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("applicant.help.expiresOn")}
            </span>
          </label>
          {uploadControl(
            "certificate-document",
            t("applicant.certDocument"),
            "certificate",
            form.certificate_document_id,
            true,
          )}
          {requiresIdentityDocument
            ? uploadControl(
                "identity-document-b",
                t("applicant.identityDocument"),
                "identity",
                form.identity_document_id,
                true,
              )
            : null}
        </div>
      )}
    </section>
  );
}
