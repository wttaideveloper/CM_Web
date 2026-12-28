"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import {
  enterpriseOnboardingSetupErrorKey,
  getEnterpriseSetupCurrencies,
  setupEnterprise,
  type EnterpriseOnboardingApiError,
  type EnterpriseSetupCurrency,
  type EnterpriseSetupPrefill,
} from "./enterprise-onboarding.service";
import { useCurrentEnterprise } from "./CurrentEnterpriseContext";

/** Localized copy required by the shared owner-only Enterprise setup form. */
export type EnterpriseSetupCopy = {
  title: string;
  description: string;
  prefillDescription: string;
  shortName: string;
  legalName: string;
  email: string;
  currency: string;
  optional: string;
  currencyLoading: string;
  currencyLoadFailed: string;
  currencyFallback: string;
  currencyRetry: string;
  submit: string;
  submitting: string;
  retry: string;
  completed: string;
  completedRetry: string;
  errors: {
    emailUsed: string;
    invalid: string;
    unauthorized: string;
    unavailable: string;
    generic: string;
    ownerRequired: string;
    tenantNotActive: string;
    multipleEnterprises: string;
    enterpriseDeactivated: string;
    invalidCurrency: string;
  };
};

type EnterpriseSetupScreenProps = {
  prefill: EnterpriseSetupPrefill | null;
  copy: EnterpriseSetupCopy;
};

function initialValue(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

function errorMessage(error: unknown, copy: EnterpriseSetupCopy): string {
  return copy.errors[enterpriseOnboardingSetupErrorKey(error)];
}

/** Renders the explicit, minimal setup operation for an eligible tenant owner. */
export default function EnterpriseSetupScreen({ prefill, copy }: EnterpriseSetupScreenProps) {
  const { refreshCurrentEnterprise } = useCurrentEnterprise();
  const [shortName, setShortName] = useState(initialValue(prefill?.business_short_name));
  const [legalName, setLegalName] = useState(initialValue(prefill?.business_legal_name));
  const [email, setEmail] = useState(initialValue(prefill?.business_email));
  const [currency, setCurrency] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [resolutionError, setResolutionError] = useState(false);
  const currenciesQuery = useQuery({
    queryKey: ["enterprise-onboarding", "active-currencies"],
    queryFn: ({ signal }) => getEnterpriseSetupCurrencies(signal),
    retry: false,
    staleTime: 30_000,
  });
  const activeCurrencies: readonly EnterpriseSetupCurrency[] = currenciesQuery.data ?? [];
  const mutation = useMutation({
    mutationFn: () => setupEnterprise({
      business_short_name: shortName.trim(),
      business_legal_name: legalName.trim(),
      business_email: email.trim(),
      ...(currency.trim() ? { base_currency: currency.trim().toUpperCase() } : {}),
    }),
    retry: false,
    onSuccess: async () => {
      setValidationError(null);
      setResolutionError(false);
      try {
        await refreshCurrentEnterprise();
      } catch {
        setResolutionError(true);
      }
    },
  });

  useEffect(() => {
    setShortName(initialValue(prefill?.business_short_name));
    setLegalName(initialValue(prefill?.business_legal_name));
    setEmail(initialValue(prefill?.business_email));
  }, [prefill]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mutation.isPending) return;
    setValidationError(null);
    setResolutionError(false);
    if (!shortName.trim() || !legalName.trim() || !email.trim()) {
      setValidationError("required");
      return;
    }
    if (currency && !activeCurrencies.some((item) => item.code === currency)) {
      setValidationError("currency");
      return;
    }
    void mutation.mutateAsync();
  };

  const apiError = mutation.error as EnterpriseOnboardingApiError | null;
  const error = validationError
    ? validationError === "currency" ? copy.errors.invalidCurrency : copy.errors.invalid
    : apiError ? errorMessage(apiError, copy) : null;

  return (
    <section className="mx-auto w-full max-w-2xl rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm" aria-labelledby="enterprise-setup-title">
      <h1 id="enterprise-setup-title" className="text-2xl font-bold text-[#06201c]">{copy.title}</h1>
      <p className="mt-2 text-sm leading-6 text-[#52736a]">{copy.description}</p>
      <p className="mt-3 rounded-xl bg-[#f4faf7] px-4 py-3 text-sm text-[#31594d]">{copy.prefillDescription}</p>
      {resolutionError ? <div role="alert" className="mt-4 rounded-xl border border-[#e8d9a8] bg-[#fffaf0] p-4 text-sm text-[#805900]"><p>{copy.completedRetry}</p><button type="button" onClick={() => void refreshCurrentEnterprise()} className="mt-3 rounded-full border border-[#d8c27b] px-4 py-2 font-semibold">{copy.retry}</button></div> : null}
      {mutation.isSuccess && !resolutionError ? <p role="status" className="mt-4 rounded-xl bg-[#e8f6ee] p-4 text-sm text-[#1f6a58]">{copy.completed}</p> : null}
      {error ? <p role="alert" className="mt-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#8f3b2f]">{error}</p> : null}
      {!mutation.isSuccess ? <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <label className="block text-sm font-semibold text-[#16332b]">{copy.shortName}<input required value={shortName} onChange={(event) => setShortName(event.target.value)} disabled={mutation.isPending} className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] px-3 font-normal disabled:opacity-60" /></label>
        <label className="block text-sm font-semibold text-[#16332b]">{copy.legalName}<input required value={legalName} onChange={(event) => setLegalName(event.target.value)} disabled={mutation.isPending} className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] px-3 font-normal disabled:opacity-60" /></label>
        <label className="block text-sm font-semibold text-[#16332b]">{copy.email}<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={mutation.isPending} className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] px-3 font-normal disabled:opacity-60" /></label>
        <label className="block text-sm font-semibold text-[#16332b]">
          {copy.currency} <span className="font-normal text-[#52736a]">({copy.optional})</span>
          <select value={currency} onChange={(event) => setCurrency(event.target.value)} disabled={mutation.isPending} className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal disabled:opacity-60">
            <option value="">{copy.optional}</option>
            {activeCurrencies.map((item) => <option key={item.code} value={item.code}>{item.code} — {item.name}</option>)}
          </select>
        </label>
        {currenciesQuery.isPending ? <p role="status" className="text-sm text-[#52736a]">{copy.currencyLoading}</p> : null}
        {currenciesQuery.isError ? (
          <div role="alert" className="rounded-xl border border-[#e8d9a8] bg-[#fffaf0] p-3 text-sm text-[#805900]">
            <p>{copy.currencyLoadFailed}</p>
            <p className="mt-1">{copy.currencyFallback}</p>
            <button type="button" onClick={() => void currenciesQuery.refetch()} disabled={currenciesQuery.isFetching} className="mt-2 font-semibold underline disabled:opacity-60">
              {copy.currencyRetry}
            </button>
          </div>
        ) : null}
        <button type="submit" disabled={mutation.isPending} className="h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60">{mutation.isPending ? copy.submitting : copy.submit}</button>
      </form> : null}
    </section>
  );
}
