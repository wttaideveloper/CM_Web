"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import OnboardingFormPreview from "../components/preview/OnboardingFormPreview";
import {
  OnboardingFormViewErrorState,
  OnboardingFormViewLoadingState,
} from "../components/preview/OnboardingFormViewStates";
import { sortSections } from "../lib/builder.helpers";
import { getOnboardingFormById } from "../services/onboarding-form.service";
import { getOnboardingFormErrorMessage } from "../services/onboarding-form-errors";
import type { OnboardingFormDto } from "../types/onboarding-form.types";
import OnboardingFormGovernancePanel from "../components/preview/OnboardingFormGovernancePanel";
import { useTranslation } from "react-i18next";

function getFormIdFromParams(params: { id?: string | string[] }) {
  return Array.isArray(params.id) ? params.id[0] ?? "" : params.id ?? "";
}

export default function OnboardingFormViewScreen({
  apiBaseUrl,
}: {
  apiBaseUrl?: string;
}) {
  const { t } = useTranslation("onboardingForms");
  const params = useParams() as { id?: string | string[] };
  const formId = getFormIdFromParams(params);
  const [form, setForm] = useState<OnboardingFormDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function fetchForm() {
      if (!formId) {
        setForm(null);
        setError("Missing onboarding form id.");
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const data = await getOnboardingFormById(formId, { apiBaseUrl });
        if (cancelled) return;
        setForm({ ...data, sections: sortSections(data.sections) });
      } catch (fetchError) {
        if (!cancelled) {
          setForm(null);
          setError(getOnboardingFormErrorMessage(fetchError, t));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void fetchForm();
    return () => { cancelled = true; };
  }, [formId, reloadToken, apiBaseUrl, t]);

  if (isLoading) return <OnboardingFormViewLoadingState />;
  if (error) return <OnboardingFormViewErrorState message={error} onRetry={() => setReloadToken((current) => current + 1)} />;
  return form ? (
    <>
      <OnboardingFormPreview form={form} />
      {form.registration_type === "individual" ? (
        <OnboardingFormGovernancePanel form={form} apiBaseUrl={apiBaseUrl} />
      ) : null}
    </>
  ) : null;
}
