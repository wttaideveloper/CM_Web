"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { RequireAuthenticated } from "@ihp/auth";
import { StatusPill } from "@ihp/ui";
import { ROUTE_PATHS } from "@/routing/route-ownership";
import { IndividualProviderFields } from "./IndividualProviderFields";
import { IndividualProviderIssueList } from "./IndividualProviderIssueList";
import { ProviderConsentsSection } from "./ProviderConsentsSection";
import { ProviderVerificationFeeCard } from "./ProviderVerificationFeeCard";
import { ProviderPortalAccessStatus } from "./ProviderPortalAccessStatus";
import { useIndividualProviderForm } from "./useIndividualProviderForm";

const INDIVIDUAL_PROVIDER_LOGIN_PATH =
  `${ROUTE_PATHS.public.auth.login}?return_to=${encodeURIComponent(ROUTE_PATHS.public.individualProviderOnboarding)}`;

/** Provides the authenticated individual-provider application experience. */
export function IndividualProviderForm() {
  const { t } = useTranslation("physicianOnboarding");

  return (
    <RequireAuthenticated
      unauthenticatedRedirectPath={INDIVIDUAL_PROVIDER_LOGIN_PATH}
      loadingFallback={
        <div
          role="status"
          aria-label={t("common.loading")}
          className="h-64 animate-pulse rounded-2xl bg-[#f0f5f2]"
        />
      }
    >
      <IndividualProviderFormContent />
    </RequireAuthenticated>
  );
}

function IndividualProviderFormContent() {
  const { t } = useTranslation("physicianOnboarding");
  const state = useIndividualProviderForm(INDIVIDUAL_PROVIDER_LOGIN_PATH);
  const issues = state.applicationIssues;

  if (state.applicationRequiresSignIn) {
    return (
      <div
        role="alert"
        className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"
      >
        <h2 className="font-semibold">
          {t("applicant.sessionExpiredTitle")}
        </h2>
        <p>{t("applicant.sessionExpired")}</p>
        <Link
          href={INDIVIDUAL_PROVIDER_LOGIN_PATH}
          className="inline-flex rounded-xl bg-[#1f6a58] px-4 py-2 font-semibold text-white transition hover:bg-[#175546] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"
        >
          {t("chrome.signIn")}
        </Link>
      </div>
    );
  }
  if (state.loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-[#f0f5f2]" />;
  }
  if (state.hasQueryError) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        <span>{t("errors.generic")}</span>
        <button
          type="button"
          onClick={state.retryQueries}
          className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }
  if (
    state.countries.length === 0 &&
    state.application?.status !== "approved"
  ) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
        {t("applicant.noActiveCountries")}
      </div>
    );
  }
  if (state.professions.length === 0 && !state.application) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
        {t("applicant.noActiveProfessions")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t("applicant.title")}</h1>
          <p className="text-sm text-[#52736a]">{t("applicant.subtitle")}</p>
        </div>
        {state.application ? (
          <StatusPill
            status={state.application.status}
            label={t(`status.${state.application.status}`)}
          />
        ) : null}
      </div>
      {state.application?.status === "submitted" ? (
        <div className="rounded-2xl border bg-[#f4f8f6] p-4 text-sm">
          {t("status.submittedLocked")}
        </div>
      ) : null}
      {state.application?.status === "changes_requested" &&
      state.application.review_note ? (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm"
        >
          {t("status.changesRequestedBanner")} {state.application.review_note}
        </div>
      ) : null}
      {state.application?.status === "suspended" ? (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm"
        >
          {t("status.suspendedBanner")}
          {state.application.review_note
            ? ` — ${state.application.review_note}`
            : ""}
        </div>
      ) : null}
      {state.application?.status === "rejected" ? (
        <div
          role="alert"
          className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm"
        >
          <p>
            {t("status.rejectedBanner")}
            {state.application.review_note
              ? ` — ${state.application.review_note}`
              : ""}
          </p>
          <button
            type="button"
            onClick={state.startNewApplication}
            className="rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-800 transition hover:bg-red-100"
          >
            {t("applicant.startNewApplication")}
          </button>
        </div>
      ) : null}
      {state.isStartingNewDraft ? (
        <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {t("applicant.newDraftStarted")}
        </p>
      ) : null}
      {state.application ? (
        <ProviderPortalAccessStatus application={state.application} />
      ) : null}
      {state.professions.length === 0 ? (
        <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {t("applicant.noActiveProfessions")}
        </p>
      ) : null}
      {state.error ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {state.error}
        </div>
      ) : null}
      {state.idTypesCountryMismatch ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <span>{t("applicant.personalIdCountryMismatch")}</span>
          <button
            type="button"
            onClick={state.retryIdTypes}
            className="rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 transition hover:bg-red-100"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : null}
      {state.notice ? (
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {t(`applicant.${state.notice}`)}
        </div>
      ) : null}
      {state.versionConflict ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <span>
            {state.versionConflict === "FORM_VERSION_OUTDATED"
              ? t("applicant.formVersionOutdated")
              : t("applicant.formVersionMismatch")}
          </span>
          <button
            type="button"
            onClick={() => void state.reloadLatestForm()}
            className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold"
          >
            {t("applicant.reloadLatestForm")}
          </button>
        </div>
      ) : null}
      {!state.locked ? (
        <IndividualProviderIssueList
          issues={issues}
          serverMissing={[
            ...(state.application?.missing ?? []),
            ...(state.submitServerErrors ?? []),
          ]}
          extraFields={state.selectedCountry?.extra_fields ?? []}
          draft={state.form}
          application={state.application}
        />
      ) : null}
      {!state.locked && state.application?.can_submit === false ? (
        <p role="status" className="text-sm text-amber-800">
          {t("applicant.submitUnavailable")}
        </p>
      ) : null}

      <form
        id="provider-application-fields"
        onSubmit={state.handleApplicationSubmit}
      >
        <IndividualProviderFields
          form={state.form}
          locked={state.fieldsLocked}
          professions={state.professions}
          countries={state.countries}
          selectedProfession={state.selectedProfession}
          selectedCountry={state.selectedCountry}
          savedCountry={state.application?.country}
          savedProfession={state.application?.profession}
          idTypes={
            state.idTypesCountryMismatch
              ? undefined
              : state.idTypesQuery.data
          }
          idTypesLoading={state.idTypesQuery.isLoading}
          idTypesError={
            state.idTypesQuery.isError
          }
          maskedPersonalId={state.application?.personal_id_number_masked}
          savedPersonalIdType={state.application?.personal_id_type}
          savedPersonalIdCountry={state.application?.country}
          savedPersonalIdDocumentId={
            state.application?.personal_id_document_id
          }
          onPatch={state.patch}
          onRetryIdTypes={() => void state.idTypesQuery.refetch()}
          uploadControl={state.uploadControl}
          dynamicConfiguration={state.dynamicConfiguration}
          customValues={state.customValueMap}
          customUploadingFieldId={state.customUploadingFieldId}
          onCustomValueChange={state.patchCustomValue}
          onCoreValueChange={state.patchCoreValue}
          onCustomUpload={state.customUpload}
          serverCustomErrors={state.submitServerErrors}
        />
      </form>

      <ProviderConsentsSection hasApplication={Boolean(state.application?.id)} />
      <ProviderVerificationFeeCard
        hasApplication={Boolean(state.application?.id)}
        application={state.application}
        draft={state.form}
      />

      {!state.locked ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={
                state.saveMutation.isPending ||
                state.submitMutation.isPending ||
                state.uploadingKind !== null
              }
              onClick={() => state.saveMutation.mutate()}
              className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
            >
              {state.saveMutation.isPending
                ? t("applicant.savingDraft")
                : t("applicant.saveDraft")}
            </button>
            <button
              type="submit"
              form="provider-application-fields"
              disabled={
                state.saveMutation.isPending ||
                state.submitMutation.isPending ||
                state.uploadingKind !== null ||
                state.personalIdConfigurationUnavailable ||
                state.application?.can_submit === false ||
                issues.length > 0
              }
              className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
            >
              {state.submitMutation.isPending
                ? t("applicant.submitting")
                : t("applicant.submit")}
            </button>
          </div>
          <p className="text-xs text-[#52736a]">
            {t("applicant.help.saveDraft")} · {t("applicant.help.submit")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
