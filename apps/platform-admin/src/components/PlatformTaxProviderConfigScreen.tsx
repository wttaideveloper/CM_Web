"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getTaxClassCatalog, getTaxProviderConfig, updateTaxProviderConfig, type CommerceRecord } from "@ihp/commerce";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformTaxExemptionsPanel from "./PlatformTaxExemptionsPanel";
import PlatformTaxLogsPanel from "./PlatformTaxLogsPanel";
import { PlatformTaxCodesEditor, PlatformTaxRegistrationsEditor } from "./PlatformTaxProviderMappingsCard";
import { toEditableRegistrations, toRegistrationPayload, validateTaxRegistrations, type EditableTaxRegistration } from "./platform-tax-registration";
import PlatformTaxRulesPanel from "./PlatformTaxRulesPanel";
import PlatformTaxHistoryPanel from "./PlatformTaxHistoryPanel";
import PlatformTaxTestCalculationCard from "./PlatformTaxTestCalculationCard";
import PlatformTaxCodeVerificationCard from "./PlatformTaxCodeVerificationCard";
import SearchableSelectField from "./SearchableSelectField";
import { getCountrySearchOptions, getStateSearchOptionsForCountry } from "./tax-jurisdiction-options";
import { friendlyTaxClassLabel } from "./stripe-tax-code-catalog";

const card = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";

function toStringRecord(record: CommerceRecord | null | undefined): Record<string, string> {
  if (!record || typeof record !== "object") return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === "string") result[key] = value;
  }
  return result;
}

function formatTaxWarning(warning: string): { key: string; values?: Record<string, string> } {
  if (/no Stripe key is set/i.test(warning)) return { key: "taxConfig.warningMissingConnection" };
  if (/key .* mode is .* but the mode is/i.test(warning)) return { key: "taxConfig.warningModeMismatch" };
  const missingClasses = warning.match(/no Stripe tax code yet: (.*?)\. Stripe Tax cannot price them/i)?.[1];
  if (missingClasses) return { key: "taxConfig.warningMissingCategories", values: { classes: formatTaxClassList(missingClasses) } };
  const unconfirmedClasses = warning.match(/Confirm the Stripe tax codes of: (.*?) before going live/i)?.[1];
  if (unconfirmedClasses) return { key: "taxConfig.warningConfirmCategories", values: { classes: formatTaxClassList(unconfirmedClasses) } };
  const expiringCount = warning.match(/^(\d+) tax registration/i)?.[1];
  if (expiringCount) return { key: "taxConfig.registrationTracker.expiringWarning", values: { count: expiringCount } };
  return { key: "taxConfig.warningGeneric" };
}

function formatTaxClassList(value: string): string {
  return value.split(",").map((classCode) => friendlyTaxClassLabel(classCode.trim())).join(", ");
}

export default function PlatformTaxProviderConfigScreen() {
  const { t } = useTranslation("platformTaxRules");
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["platform-commerce", "tax", "provider-config"],
    queryFn: () => getTaxProviderConfig(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const taxClassesQuery = useQuery({
    queryKey: ["platform-commerce", "tax", "classes"],
    queryFn: () => getTaxClassCatalog(platformCommerceRequest),
    retry: false,
    staleTime: 60_000,
  });
  const [provider, setProvider] = useState<"stripe_tax" | "manual">("manual");
  const [mode, setMode] = useState<"test" | "live">("test");
  const [fallback, setFallback] = useState<"manual_fallback" | "block_checkout">("manual_fallback");
  const [registrationCountry, setRegistrationCountry] = useState("");
  const [registrationState, setRegistrationState] = useState("");
  const [registrationPostalCode, setRegistrationPostalCode] = useState("");
  const [requireTaxClass, setRequireTaxClass] = useState(false);
  const [registrations, setRegistrations] = useState<EditableTaxRegistration[]>([]);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [registrationPostalError, setRegistrationPostalError] = useState(false);
  const [taxCodes, setTaxCodes] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const countryOptions = useMemo(() => getCountrySearchOptions(), []);
  const stateOptions = useMemo(() => getStateSearchOptionsForCountry(registrationCountry), [registrationCountry]);
  const configuredStripeMode = query.data?.stripe_key_mode === "test" || query.data?.stripe_key_mode === "live"
    ? query.data.stripe_key_mode
    : null;
  const stripeModeMismatch = Boolean(query.data?.stripe_key_set && configuredStripeMode && configuredStripeMode !== mode);

  if (query.data && !loaded) {
    setProvider(query.data.provider);
    setMode(query.data.mode);
    setFallback(query.data.fallback_policy);
    setRegistrationCountry(query.data.registration_country ?? "");
    setRegistrationState(query.data.registration_state ?? "");
    setRegistrationPostalCode(query.data.registration_postal_code ?? "");
    setRequireTaxClass(Boolean(query.data.require_tax_class));
    setRegistrations(toEditableRegistrations(query.data.registrations));
    setTaxCodes(toStringRecord(query.data.tax_codes));
    setLoaded(true);
  }

  const mutation = useMutation({
    mutationFn: () => {
      const cleanedCodes: Record<string, string> = {};
      for (const [k, v] of Object.entries(taxCodes)) {
        if (v.trim()) cleanedCodes[k] = v.trim();
      }
      return updateTaxProviderConfig(
        {
          provider,
          mode,
          fallback_policy: fallback,
          registration_country: registrationCountry.trim().toUpperCase() || null,
          registration_state: registrationState.trim() || null,
          registration_postal_code: registrationPostalCode.trim() || null,
          require_tax_class: requireTaxClass,
          registrations: toRegistrationPayload(registrations),
          tax_codes: cleanedCodes,
        },
        platformCommerceRequest,
      );
    },
    onSuccess: () => {
      setConfirmSave(false);
      void queryClient.invalidateQueries({ queryKey: ["platform-commerce", "tax", "provider-config"] });
    },
  });

  return (
    <div className="space-y-5" aria-labelledby="tax-provider-title">
      <div>
        <h2 id="tax-provider-title" className="text-lg font-bold text-[#06201c]">Tax Provider Configuration</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-[#52736a]">{t("configurationDescription")}</p>
        <p className="mt-2 max-w-2xl rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3 text-xs leading-5 text-[#52736a]" role="status">{t("enterpriseProfileDependency")}</p>
      </div>
      {query.isPending ? <p className="text-sm text-[#52736a]" role="status">{t("taxConfig.loading")}</p> : null}
      {query.isError ? <p className="text-sm text-[#b42318]" role="alert">{t("configLoadFailed")} <button type="button" onClick={() => void query.refetch()} className="ml-1 font-semibold underline">{t("retry")}</button></p> : null}
      <PlatformTaxTestCalculationCard />
      <PlatformTaxRulesPanel
        provider={loaded ? provider : null}
        fallbackPolicy={loaded ? fallback : null}
      />
      <PlatformTaxHistoryPanel />
      <PlatformTaxExemptionsPanel />
      <PlatformTaxLogsPanel />
      {query.data ? (
        <section className={card}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm font-semibold text-[#31594d]">{t("taxConfig.provider")}
              <select value={provider} onChange={(e) => setProvider(e.target.value as "stripe_tax" | "manual")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
                <option value="stripe_tax">{t("stripeTaxProvider")}</option>
                <option value="manual">{t("manualProvider")}</option>
              </select>
              <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxConfig.providerHelp")}</span>
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{t("taxConfig.mode")}
              <select value={mode} onChange={(e) => setMode(e.target.value as "test" | "live")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
                <option value="test">{t("testMode")}</option>
                <option value="live">{t("liveMode")}</option>
              </select>
              <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxConfig.modeHelp")}</span>
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{t("taxConfig.fallbackPolicy")}
              <select value={fallback} onChange={(e) => setFallback(e.target.value as "manual_fallback" | "block_checkout")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
                <option value="manual_fallback">{t("manualFallbackPolicy")}</option>
                <option value="block_checkout">{t("blockCheckoutPolicy")}</option>
              </select>
              <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxConfig.fallbackHelp")}</span>
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{t("taxConfig.originCountry")}
              <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxConfig.originCountryHelp")}</span>
              <SearchableSelectField value={registrationCountry} options={countryOptions} placeholder={t("countrySearchPlaceholder")} onChange={(value) => { if (value !== registrationCountry) { setRegistrationCountry(value); setRegistrationState(""); setRegistrationPostalCode(""); setRegistrationPostalError(false); } }} />
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{t("taxConfig.originState")}
              <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxConfig.originStateHelp")}</span>
              <SearchableSelectField value={registrationState} options={stateOptions} placeholder={t("stateSearchPlaceholder")} allowCustomValue onChange={(value) => setRegistrationState(value.toUpperCase())} />
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{t("taxConfig.originPostalCode")}
              <input value={registrationPostalCode} onChange={(event) => { setRegistrationPostalCode(event.target.value); setRegistrationPostalError(false); }} placeholder={t("taxConfig.originPostalCodePlaceholder")} maxLength={20} aria-invalid={registrationPostalError} aria-describedby="tax-provider-postal-code-help" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm" />
              <span id="tax-provider-postal-code-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("taxConfig.originPostalCodeHelp")}</span>
              {registrationPostalError ? <span className="mt-1 block text-xs font-normal text-[#b42318]" role="alert">{t("taxConfig.originPostalCodeRequired")}</span> : null}
            </label>
            <div className="flex flex-col justify-center gap-2 pt-1 text-sm text-[#52736a] sm:pt-5">
              <span>{t("taxConfig.stripeConnection")}: {t(query.data.stripe_key_set ? "taxConfig.connected" : "taxConfig.notConnected")}{configuredStripeMode ? ` (${t(configuredStripeMode === "live" ? "liveMode" : "testMode")})` : ""}</span>
              <label className="flex items-center gap-2 font-semibold text-[#31594d]">
                <input type="checkbox" checked={requireTaxClass} onChange={(e) => setRequireTaxClass(e.target.checked)} />
                {t("taxConfig.requireTaxClass")}
              </label>
              <span className="text-xs">{t("requireTaxClassDependency")}</span>
            </div>
          </div>
          {provider === "manual" ? <p className="mt-3 rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-3 text-sm text-[#52736a]" role="status">{t("manualProviderDependency")}</p> : null}
          {provider === "stripe_tax" && !query.data.stripe_key_set ? <p className="mt-3 rounded-xl border border-[#f1d2a1] bg-[#fffaf0] p-3 text-sm text-[#704900]" role="status">{t("stripeKeyRequiredDependency")}</p> : null}
          {provider === "stripe_tax" && stripeModeMismatch && configuredStripeMode ? <p className="mt-3 rounded-xl border border-[#f1d2a1] bg-[#fffaf0] p-3 text-sm text-[#704900]" role="status">{t("stripeModeMismatchDependency", { configuredMode: t(configuredStripeMode === "live" ? "liveMode" : "testMode"), selectedMode: t(mode === "live" ? "liveMode" : "testMode") })}</p> : null}
          {provider === "stripe_tax" && fallback === "block_checkout" ? <p className="mt-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#8f3b2f]" role="status">{t("blockCheckoutDependency")}</p> : null}
          {provider === "stripe_tax" && taxClassesQuery.isPending ? <p className="mt-3 text-sm text-[#52736a]" role="status">{t("taxClassesLoading")}</p> : null}
          {provider === "stripe_tax" && taxClassesQuery.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{t("taxClassesLoadFailed")} <button type="button" onClick={() => void taxClassesQuery.refetch()} className="ml-1 font-semibold underline">{t("retry")}</button></p> : null}
          <PlatformTaxRegistrationsEditor registrations={registrations} onChange={(next) => {
            setRegistrations(next);
            setRegistrationError(null);
          }} />
          {registrationError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t(`taxConfig.registration${registrationError[0]!.toUpperCase()}${registrationError.slice(1)}`)}</p> : null}
          <PlatformTaxCodesEditor taxClasses={taxClassesQuery.data?.items ?? []} taxCodes={taxCodes} onChange={setTaxCodes} />
          <PlatformTaxCodeVerificationCard />
          <button type="button" disabled={mutation.isPending} onClick={() => {
            if (registrationCountry.trim().toUpperCase() === "US" && !registrationPostalCode.trim()) {
              setRegistrationPostalError(true);
              return;
            }
            const validationError = validateTaxRegistrations(registrations);
            if (validationError) {
              setRegistrationError(validationError);
              return;
            }
            setRegistrationError(null);
            setConfirmSave(true);
          }} className="mt-4 w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60 sm:w-auto">
            {mutation.isPending ? t("taxConfig.saving") : t("taxConfig.save")}
          </button>
          {query.data.warnings?.length ? <div className="mt-4 rounded-xl border border-[#f1d2a1] bg-[#fffaf0] p-4" role="status"><p className="text-sm font-bold text-[#8a5300]">{t("taxConfig.reviewSetup")}</p><ul className="mt-2 space-y-1 text-sm text-[#704900]">{query.data.warnings.map((warning, index) => { const formatted = formatTaxWarning(warning); return <li key={index}>• {t(formatted.key, { ...formatted.values, defaultValue: formatted.key === "taxConfig.registrationTracker.expiringWarning" ? "{{count}} tracked registration records expire soon. Review their dates." : undefined })}</li>; })}</ul></div> : null}
          {mutation.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{t("saveFailed")}</p> : null}
          {mutation.isSuccess ? <p className="mt-3 text-sm font-medium text-[#167550]" role="status">{t("taxConfig.saved")}</p> : null}
        </section>
      ) : null}
      <ConfirmationDialog
        open={confirmSave}
        title={t(mode === "live" ? "taxConfig.confirmLiveTitle" : "taxConfig.confirmTitle")}
        description={t("confirmConfigDescription", {
          provider: t(provider === "stripe_tax" ? "stripeTaxProvider" : "manualProvider"),
          mode: t(mode === "live" ? "liveMode" : "testMode"),
          fallback: t(fallback === "block_checkout" ? "blockCheckoutPolicy" : "manualFallbackPolicy"),
          requireTaxClass: t(requireTaxClass ? "enabled" : "disabled"),
          registrationCountry: registrationCountry || t("notConfigured"),
          registrationPostalCode: registrationPostalCode.trim() || t("notConfigured"),
        })}
        confirmLabel={t("taxConfig.confirm")}
        destructive={mode === "live"}
        pending={mutation.isPending}
        error={mutation.isError ? t("saveFailed") : null}
        onCancel={() => setConfirmSave(false)}
        onConfirm={() => mutation.mutate()}
      />
    </div>
  );
}
