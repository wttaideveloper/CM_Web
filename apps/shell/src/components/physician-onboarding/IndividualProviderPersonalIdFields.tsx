"use client";

import { useTranslation } from "react-i18next";
import type {
  CountryIdTypesResponse,
  CountryRule,
  PhysicianApplicationDraftInput,
} from "@ihp/physician-onboarding/types";
import {
  isValidPersonalIdNumber,
  normalizePersonalIdNumberInput,
} from "@ihp/physician-onboarding/form";
import type { IndividualProviderUploadControl } from "./IndividualProviderFields.types";

const inputClass =
  "w-full rounded-xl border border-[#e1ebe6] bg-white px-3 py-2 text-sm text-[#06201c] disabled:bg-[#f4f8f6]";

/** Props for country-specific personal ID fields and document requirements. */
interface IndividualProviderPersonalIdFieldsProps {
  form: PhysicianApplicationDraftInput;
  locked: boolean;
  country: CountryRule;
  idTypes?: CountryIdTypesResponse;
  loading: boolean;
  hasError: boolean;
  maskedPersonalId?: string | null;
  savedPersonalIdType?: string | null;
  savedPersonalIdCountry?: string | null;
  savedPersonalIdDocumentId?: string | null;
  onPatch: (value: Partial<PhysicianApplicationDraftInput>) => void;
  onRetry: () => void;
  uploadControl: IndividualProviderUploadControl;
}

/** Renders configured ID types without exposing a previously saved ID number. */
export function IndividualProviderPersonalIdFields({
  form,
  locked,
  country,
  idTypes,
  loading,
  hasError,
  maskedPersonalId,
  savedPersonalIdType,
  savedPersonalIdCountry,
  savedPersonalIdDocumentId,
  onPatch,
  onRetry,
  uploadControl,
}: IndividualProviderPersonalIdFieldsProps) {
  const { t } = useTranslation("physicianOnboarding");
  const idTypeOptions = idTypes?.id_types ?? [];
  const personalIdRequired = country.requires_personal_id || idTypes?.required === true;
  const selectedIdType = idTypeOptions.find(
    (idType) => idType.code === form.personal_id_type,
  );
  const savedIdMatchesSelection =
    Boolean(maskedPersonalId) &&
    form.personal_id_type === savedPersonalIdType &&
    form.country === savedPersonalIdCountry;
  const personalIdTypeUnavailable =
    Boolean(form.personal_id_type) &&
    Boolean(idTypes) &&
    !selectedIdType;
  const personalIdNumberRequired =
    (personalIdRequired || Boolean(form.personal_id_type)) &&
    !savedIdMatchesSelection;
  const uploadedNewDocument =
    form.personal_id_document_id &&
    form.personal_id_document_id !== savedPersonalIdDocumentId;
  const personalIdDocumentId = savedIdMatchesSelection
    ? form.personal_id_document_id ?? savedPersonalIdDocumentId ?? undefined
    : uploadedNewDocument
      ? form.personal_id_document_id
      : undefined;
  const showPersonalId =
    personalIdRequired ||
    idTypeOptions.length > 0 ||
    Boolean(form.personal_id_type) ||
    Boolean(maskedPersonalId);
  const personalIdNumberInvalid = Boolean(
    form.personal_id_number?.trim() &&
      !isValidPersonalIdNumber(
        form.personal_id_number,
        selectedIdType?.pattern,
      ),
  );
  const personalIdNumberErrorId = "personal-id-number-format-error";

  if (!showPersonalId) return null;

  return (
    <section className="grid gap-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6 md:grid-cols-2">
      <h2 className="font-semibold md:col-span-2">
        {t("applicant.personalIdTitle")}
      </h2>
      {maskedPersonalId && savedIdMatchesSelection ? (
        <p className="text-xs md:col-span-2">
          {t("applicant.personalIdSavedHint", { masked: maskedPersonalId })}
        </p>
      ) : null}
      {maskedPersonalId && !savedIdMatchesSelection ? (
        <p className="text-xs md:col-span-2">
          {t("applicant.personalIdReentryRequired")}
        </p>
      ) : null}
      {loading ? (
        <p role="status" className="text-xs text-[#52736a] md:col-span-2">
          {t("common.loading")}
        </p>
      ) : null}
      {hasError ? (
        <div
          role="alert"
          className="flex items-center justify-between text-xs text-red-700 md:col-span-2"
        >
          <span>{t("errors.generic")}</span>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : null}
      {!loading && !hasError && personalIdRequired && idTypeOptions.length === 0 ? (
        <p role="alert" className="text-xs text-red-700 md:col-span-2">
          {t("applicant.personalIdConfigMissing")}
        </p>
      ) : null}
      {personalIdTypeUnavailable ? (
        <p role="alert" className="text-xs text-red-700 md:col-span-2">
          {t("applicant.personalIdTypeUnavailable")}
        </p>
      ) : null}
      {idTypeOptions.length > 0 ? (
        <>
          <label className="text-xs">
            {t("applicant.personalIdType")}
            {personalIdRequired ? (
              <span aria-hidden="true"> *</span>
            ) : null}
            <select
              required={personalIdRequired}
              disabled={locked}
              value={personalIdTypeUnavailable ? "" : form.personal_id_type ?? ""}
              onChange={(event) => {
                const personalIdType = event.target.value;
                onPatch({
                  personal_id_type: personalIdType,
                  personal_id_number: undefined,
                  personal_id_expires_on: null,
                  personal_id_document_id: undefined,
                });
              }}
              className={inputClass}
            >
              <option value="">{t("applicant.placeholders.personalIdType")}</option>
              {idTypeOptions.map((idType) => (
                <option key={idType.code} value={idType.code}>
                  {idType.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("applicant.help.personalIdType")}
            </span>
          </label>
          <label className="text-xs">
            {t("applicant.personalIdNumber")}
            {personalIdNumberRequired ? (
              <span aria-hidden="true"> *</span>
            ) : null}
            <input
              required={personalIdNumberRequired}
              disabled={locked}
              autoComplete="off"
              placeholder={
                selectedIdType?.example ??
                t("applicant.placeholders.personalIdNumber")
              }
              value={form.personal_id_number ?? ""}
              onChange={(event) =>
                onPatch({
                  personal_id_number: normalizePersonalIdNumberInput(
                    event.target.value,
                  ),
                })
              }
              aria-invalid={personalIdNumberInvalid || undefined}
              aria-describedby={
                personalIdNumberInvalid ? personalIdNumberErrorId : undefined
              }
              className={inputClass}
            />
            {personalIdNumberInvalid ? (
              <span
                id={personalIdNumberErrorId}
                role="alert"
                className="mt-1 block text-xs text-red-700"
              >
                {t("applicant.personalIdInvalidFormat", {
                  example:
                    selectedIdType?.example ??
                    t("applicant.placeholders.personalIdNumber"),
                })}
              </span>
            ) : null}
            {selectedIdType?.example ? (
              <span className="mt-1 block text-xs text-[#52736a]">
                {t("applicant.personalIdExample", {
                  example: selectedIdType.example,
                })}
              </span>
            ) : null}
            <span className="mt-1 block text-xs text-[#52736a]">
              {t("applicant.help.personalIdNumber")}
            </span>
          </label>
          {selectedIdType?.requires_expiry ? (
            <label className="text-xs">
              {t("applicant.expiresOn")} <span aria-hidden="true">*</span>
              <input
                type="date"
                required
                disabled={locked}
                value={form.personal_id_expires_on ?? ""}
                onChange={(event) =>
                  onPatch({
                    personal_id_expires_on: event.target.value || null,
                  })
                }
                className={inputClass}
              />
              <span className="mt-1 block text-xs text-[#52736a]">
                {t("applicant.help.personalIdExpiresOn")}
              </span>
            </label>
          ) : null}
          {uploadControl(
            "personal-id-document",
            t("applicant.personalIdDocument"),
            "personal_id",
            personalIdDocumentId,
            Boolean(selectedIdType?.document_required),
          )}
        </>
      ) : null}
    </section>
  );
}
