"use client";

import { useTranslation } from "react-i18next";
import {
  createDraftCountryChangePatch,
  createDraftProfessionChangePatch,
  isValidEmailAddress,
  isValidLinkedInProfileUrl,
  MAX_PROVIDER_BIO_LENGTH,
  MAX_PROVIDER_YEARS_EXPERIENCE,
} from "@ihp/physician-onboarding/form";
import type {
  CountryRule,
  PhysicianApplicationDraftInput,
  ProfessionConfig,
} from "@ihp/physician-onboarding/types";

const inputClass =
  "w-full rounded-xl border border-[#e1ebe6] bg-white px-3 py-2 text-sm text-[#06201c] disabled:bg-[#f4f8f6]";

/** Props for applicant identity, profession, country, and profile fields. */
interface IndividualProviderProfileFieldsProps {
  form: PhysicianApplicationDraftInput;
  locked: boolean;
  professions: ProfessionConfig[];
  countries: CountryRule[];
  savedCountry?: string | null;
  savedProfession?: string | null;
  onPatch: (value: Partial<PhysicianApplicationDraftInput>) => void;
}

/** Renders the provider's registration selection and professional profile. */
export function IndividualProviderProfileFields({
  form,
  locked,
  professions,
  countries,
  savedCountry,
  savedProfession,
  onPatch,
}: IndividualProviderProfileFieldsProps) {
  const { t } = useTranslation("physicianOnboarding");

  return (
    <>
      <section className="grid gap-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6 md:grid-cols-2">
        <label className="text-xs font-medium text-[#52736a]">
          {t("applicant.selectProfession")} <span aria-hidden="true">*</span>
          <select
            required
            disabled={locked || professions.length === 0}
            value={form.profession ?? ""}
            onChange={(event) =>
              onPatch(createDraftProfessionChangePatch(event.target.value))
            }
            className={inputClass}
          >
            <option value="">{t("applicant.placeholders.selectProfession")}</option>
            {professions.map((profession) => (
              <option key={profession.code} value={profession.code}>
                {profession.label}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs font-normal text-[#52736a]">
            {t("applicant.help.profession")}
          </span>
        </label>
        <label className="text-xs font-medium text-[#52736a]">
          {t("applicant.selectCountry")} <span aria-hidden="true">*</span>
          <select
            required
            disabled={locked}
            value={form.country ?? ""}
            onChange={(event) =>
              onPatch(createDraftCountryChangePatch(event.target.value))
            }
            className={inputClass}
          >
            <option value="">{t("applicant.placeholders.selectCountry")}</option>
            {countries.map((country) => (
              <option key={country.country} value={country.country}>
                {country.country_name}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs font-normal text-[#52736a]">
            {t("applicant.help.country")}
          </span>
        </label>
        {savedCountry && form.country && savedCountry !== form.country ? (
          <p role="status" className="text-xs text-amber-800 md:col-span-2">
            {t("applicant.countryChangeReviewHint")}
          </p>
        ) : null}
        {savedProfession &&
        form.profession &&
        savedProfession !== form.profession ? (
          <p role="status" className="text-xs text-amber-800 md:col-span-2">
            {t("applicant.professionChangeReviewHint")}
          </p>
        ) : null}
      </section>

      <section className="grid gap-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6 md:grid-cols-2">
        <h2 className="font-semibold md:col-span-2">
          {t("applicant.profileTitle")}
        </h2>
        {(
          [
            ["full_name", "fullName", "text"],
            ["email", "email", "email"],
            ["phone", "phone", "tel"],
            ["specialty", "specialty", "text"],
            ["qualification", "qualification", "text"],
            ["linkedin_url", "linkedinUrl", "url"],
          ] as const
        ).map(([field, label, type]) => (
          <label
            key={field}
            className="text-xs font-medium text-[#52736a]"
          >
            {t(`applicant.${label}`)}
            {field !== "linkedin_url" ? (
              <span aria-hidden="true"> *</span>
            ) : null}
            <input
              type={type}
              required={field !== "linkedin_url"}
              aria-describedby={
                field === "linkedin_url"
                  ? "linkedin-profile-help"
                  : undefined
              }
              disabled={locked}
              placeholder={t(`applicant.placeholders.${label}`)}
              value={String(form[field] ?? "")}
              onChange={(event) => onPatch({ [field]: event.target.value })}
              className={inputClass}
            />
            {field === "linkedin_url" &&
            form.linkedin_url?.trim() &&
            !isValidLinkedInProfileUrl(form.linkedin_url) ? (
              <span role="alert" className="mt-1 block text-xs font-normal text-red-700">
                {t("applicant.invalidLinkedinProfile")}
              </span>
            ) : field === "email" &&
            form.email?.trim() &&
            !isValidEmailAddress(form.email) ? (
              <span role="alert" className="mt-1 block text-xs font-normal text-red-700">
                {t("validation.invalid", { field: t("applicant.email") })}
              </span>
            ) : null}
            <span
              id={field === "linkedin_url" ? "linkedin-profile-help" : undefined}
              className="mt-1 block text-xs font-normal text-[#52736a]"
            >
              {t(`applicant.help.${label}`)}
            </span>
          </label>
        ))}
        <label className="text-xs font-medium text-[#52736a]">
          {t("applicant.yearsExperience")} <span aria-hidden="true">*</span>
          <input
            type="number"
            min={0}
            max={MAX_PROVIDER_YEARS_EXPERIENCE}
            step={1}
            required
            disabled={locked}
            placeholder={t("applicant.placeholders.yearsExperience")}
            value={form.years_experience ?? ""}
            onChange={(event) =>
              onPatch({
                years_experience:
                  event.target.value === ""
                    ? undefined
                    : Number(event.target.value),
              })
            }
            className={inputClass}
          />
          {form.years_experience !== undefined &&
          (!Number.isInteger(form.years_experience) ||
            form.years_experience < 0 ||
            form.years_experience > MAX_PROVIDER_YEARS_EXPERIENCE) ? (
            <span role="alert" className="mt-1 block text-xs font-normal text-red-700">
              {t("applicant.invalidYearsExperience")}
            </span>
          ) : null}
          <span className="mt-1 block text-xs font-normal text-[#52736a]">
            {t("applicant.help.yearsExperience")}
          </span>
        </label>
        <label className="text-xs font-medium text-[#52736a] md:col-span-2">
          {t("applicant.bio")} <span aria-hidden="true">*</span>
          <textarea
            rows={3}
            maxLength={MAX_PROVIDER_BIO_LENGTH}
            required
            disabled={locked}
            placeholder={t("applicant.placeholders.bio")}
            value={form.bio ?? ""}
            onChange={(event) => onPatch({ bio: event.target.value })}
            className={inputClass}
          />
          <span className="mt-1 flex items-center justify-between text-xs font-normal text-[#52736a]">
            <span>{t("applicant.help.bio")}</span>
            <span aria-live="polite">
              {(form.bio?.length ?? 0).toLocaleString()} / {MAX_PROVIDER_BIO_LENGTH.toLocaleString()}
            </span>
          </span>
        </label>
      </section>
    </>
  );
}
