"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { commercePost, getPaymentPolicy } from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";
import { getCountryJurisdictionOptions } from "@ihp/enterprises/jurisdiction-options";
import { useTranslation } from "react-i18next";

import {
  ENTERPRISE_BILLING_POLICY_QUERY_KEY,
  formatEnterpriseGateway,
  formatEnterpriseGatewaySource,
  getStripeGatewayErrorKey,
  normalizeStripeGatewayConnectionResponse,
  validateStripeConnectCountry,
  type StripeGatewayConnectionResponse,
} from "../lib/enterprise-gateway-connection";
import EnterpriseSearchableSelectField from "./EnterpriseSearchableSelectField";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;
const CARD_CLASS_NAME = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";
const COUNTRY_OPTIONS = getCountryJurisdictionOptions();

function formatStripeExpiresAt(value: string | null): string | null {
  if (!value) return null;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return null;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

/** Optional effective gateway metadata shown alongside the enterprise billing policy. */
export interface EnterpriseGatewayConnectionCardProps {
  effectiveGateway?: string | null;
  gatewaySource?: string | null;
  gatewayConfigured?: boolean | null;
}

/** Renders enterprise billing gateway mode and Stripe Connect actions when Open Mode is enabled. */
export default function EnterpriseGatewayConnectionCard({
  effectiveGateway,
  gatewaySource,
  gatewayConfigured,
}: EnterpriseGatewayConnectionCardProps) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const queryClient = useQueryClient();
  const [country, setCountry] = useState("");
  const [countryError, setCountryError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stripeDetails, setStripeDetails] = useState<StripeGatewayConnectionResponse | null>(null);
  const [confirmAction, setConfirmAction] = useState<"connect" | "refresh" | null>(null);

  const policyQuery = useQuery({
    queryKey: ENTERPRISE_BILLING_POLICY_QUERY_KEY,
    queryFn: () => getPaymentPolicy(REQUEST_OPTIONS),
    retry: false,
    staleTime: 30_000,
  });

  const connectMutation = useMutation({
    mutationFn: async () => {
      const validated = validateStripeConnectCountry(country);
      if ("error" in validated) throw new Error(t(`stripeConnectValidation.${validated.error}`));
      return normalizeStripeGatewayConnectionResponse(
        await commercePost<unknown, { country: string }>("/billing/gateway-connections/stripe", { country: validated.value }, REQUEST_OPTIONS),
      );
    },
    onSuccess: (result) => {
      setCountryError(null);
      setLink(result.onboardingUrl);
      setStripeDetails(result);
      setNotice(result.statusMessage ?? (result.onboardingUrl ? t("stripeConnectLinkReady") : t("stripeConnectSubmitted")));
      setConfirmAction(null);
      void queryClient.invalidateQueries({ queryKey: ENTERPRISE_BILLING_POLICY_QUERY_KEY });
    },
  });

  const refreshMutation = useMutation({
    mutationFn: async () => normalizeStripeGatewayConnectionResponse(
      await commercePost<unknown, Record<string, never>>("/billing/gateway-connections/stripe/refresh", {}, REQUEST_OPTIONS),
    ),
    onSuccess: (result) => {
      setLink(result.onboardingUrl);
      setStripeDetails(result);
      setNotice(result.statusMessage ?? t("stripeConnectStatusRefreshed"));
      setConfirmAction(null);
      void queryClient.invalidateQueries({ queryKey: ENTERPRISE_BILLING_POLICY_QUERY_KEY });
    },
  });

  const onConnect = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setNotice(null);
    setLink(null);
    const validated = validateStripeConnectCountry(country);
    if ("error" in validated) {
      setCountryError(t(`stripeConnectValidation.${validated.error}`));
      return;
    }
    setCountryError(null);
    setConfirmAction("connect");
  };
  const confirmGatewayAction = () => {
    if (confirmAction === "connect") connectMutation.mutate();
    if (confirmAction === "refresh") refreshMutation.mutate();
  };
  const confirmError = confirmAction === "connect"
    ? connectMutation.isError ? t(getStripeGatewayErrorKey(connectMutation.error, "connect")) : null
    : confirmAction === "refresh" && refreshMutation.isError ? t(getStripeGatewayErrorKey(refreshMutation.error, "refresh")) : null;

  if (policyQuery.isPending) {
    return (
      <section className={CARD_CLASS_NAME} aria-busy="true" aria-label={t("billingPolicyLoading")}>
        <div className="h-6 w-56 animate-pulse rounded bg-[#edf3f0]" />
        <div className="mt-3 h-20 animate-pulse rounded-xl bg-[#f4faf7]" />
      </section>
    );
  }

  if (policyQuery.isError) {
    return (
      <section className={CARD_CLASS_NAME} role="alert">
        <h2 className="text-lg font-bold text-[#06201c]">{t("billingPolicyTitle")}</h2>
        <p className="mt-2 text-sm text-[#b42318]">{t("billingPolicyLoadFailed")}</p>
        <button type="button" onClick={() => void policyQuery.refetch()} className="mt-3 rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58]">{t("retry")}</button>
      </section>
    );
  }

  const policy = policyQuery.data;
  const openMode = policy.enterprise_gateway_selection;
  const source = formatEnterpriseGatewaySource(gatewaySource);
  const sourceLabel = source === "platform_default"
    ? t("gatewaySourcePlatformDefault")
    : source === "enterprise"
      ? t("gatewaySourceEnterprise")
      : source
        ? formatEnterpriseGateway(source)
        : t("billingPolicyUnavailable");

  return (
    <section className={CARD_CLASS_NAME} aria-labelledby="enterprise-gateway-policy-title">
      <div>
        <h2 id="enterprise-gateway-policy-title" className="text-lg font-bold text-[#06201c]">{t("billingPolicyTitle")}</h2>
        <p className="mt-1 text-sm text-[#52736a]">{t("billingPolicyDescription")}</p>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3">
          <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">{t("activeGatewayMode")}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#06201c]">{openMode ? t("openMode") : t("platformControlledMode")}</dd>
        </div>
        <div className="rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3">
          <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">{t("platformGateway")}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#06201c]">{formatEnterpriseGateway(policy.platform_gateway)}</dd>
        </div>
        <div className="rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3">
          <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">{t("effectiveGateway")}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#06201c]">{formatEnterpriseGateway(effectiveGateway?.trim() || policy.platform_gateway)}</dd>
        </div>
        <div className="rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3">
          <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">{t("gatewayConfiguration")}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#06201c]">{gatewayConfigured === true ? t("configured") : gatewayConfigured === false ? t("notConfigured") : t("billingPolicyUnavailable")}</dd>
          <dd className="mt-1 text-xs text-[#52736a]">{t("gatewaySource", { source: sourceLabel })}</dd>
        </div>
        <div className="rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3">
          <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">{t("settlementMode")}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#06201c]">{t(policy.settlement_mode === "automatic" ? "automaticSettlement" : "manualSettlement")}</dd>
        </div>
        <div className="rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3">
          <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">{t("clearingHoldDays")}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#06201c]">{t("clearingHoldDaysValue", { days: policy.hold_days })}</dd>
        </div>
        <div className="rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3">
          <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">{t("savedMethods")}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#06201c]">{t(policy.saved_methods_enabled ? "enabled" : "disabled")}</dd>
          <dd className="mt-1 text-xs text-[#52736a]">{t("savedMethodsEnterpriseNote")}</dd>
        </div>
      </dl>

      <p className={`mt-4 rounded-xl border p-4 text-sm ${policy.settlement_mode === "automatic" ? "border-[#f5d59c] bg-[#fffaf0] text-[#8a5300]" : "border-[#edf3f0] bg-[#f9fcfa] text-[#52736a]"}`} role="status">
        {t(policy.settlement_mode === "automatic" ? "automaticSettlementLimits" : "manualSettlementLimits")}
      </p>

      {!openMode ? (
        <p className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4 text-sm text-[#52736a]" role="status">
          {t("stripeConnectBlockedByPolicy", { platformGateway: formatEnterpriseGateway(policy.platform_gateway) })}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <form onSubmit={onConnect} className="rounded-xl border border-[#edf3f0] p-4">
            <h3 className="text-sm font-bold text-[#06201c]">{t("connectStripe")}</h3>
            <p className="mt-1 text-xs text-[#52736a]">{t("stripeConnectCountryCodeHelper")}</p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="text-sm font-semibold text-[#31594d]">
                {t("merchantCountry")}
                <EnterpriseSearchableSelectField
                  value={country}
                  options={COUNTRY_OPTIONS}
                  placeholder={t("stripeConnectCountryPlaceholder")}
                  onChange={(value) => { setCountry(value); setCountryError(null); setNotice(null); }}
                  descriptionId="stripe-connect-country-help"
                />
                <span id="stripe-connect-country-help" className="mt-1 block max-w-sm text-xs font-normal text-[#52736a]">{t("stripeConnectCountryHelper")}</span>
              </label>
              <button type="submit" disabled={connectMutation.isPending} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
                {connectMutation.isPending ? t("stripeConnecting") : t("connectStripe")}
              </button>
              <button type="button" disabled={refreshMutation.isPending} onClick={() => { setNotice(null); setConfirmAction("refresh"); }} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d] disabled:opacity-60">
                {refreshMutation.isPending ? t("stripeRefreshing") : t("refreshStripeStatus")}
              </button>
            </div>
            {countryError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{countryError}</p> : null}
          </form>

          {connectMutation.isError && !confirmAction ? <p className="text-sm text-[#b42318]" role="alert">{t(getStripeGatewayErrorKey(connectMutation.error, "connect"))}</p> : null}
          {refreshMutation.isError && !confirmAction ? <p className="text-sm text-[#b42318]" role="alert">{t(getStripeGatewayErrorKey(refreshMutation.error, "refresh"))}</p> : null}
          {notice ? <p className="text-sm font-medium text-[#167550]" role="status">{notice}</p> : null}
          {stripeDetails ? (
            <dl className="grid gap-3 rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-3 sm:grid-cols-2">
              {stripeDetails.status ? <div><dt className="text-xs font-semibold text-[#52736a]">{t("stripeConnectStatus")}</dt><dd className="mt-1 text-sm font-semibold text-[#06201c]">{stripeDetails.status}</dd></div> : null}
              {stripeDetails.accountId ? <div><dt className="text-xs font-semibold text-[#52736a]">{t("stripeConnectAccountId")}</dt><dd className="mt-1 break-all text-sm font-semibold text-[#06201c]">{stripeDetails.accountId}</dd></div> : null}
              {formatStripeExpiresAt(stripeDetails.expiresAt) ? <div><dt className="text-xs font-semibold text-[#52736a]">{t("stripeConnectExpiresAt")}</dt><dd className="mt-1 text-sm font-semibold text-[#06201c]">{formatStripeExpiresAt(stripeDetails.expiresAt)}</dd></div> : null}
              {stripeDetails.requirementsDue.length ? <div className="sm:col-span-2"><dt className="text-xs font-semibold text-[#52736a]">{t("stripeConnectRequirementsDue")}</dt><dd className="mt-1 text-sm text-[#06201c]"><ul className="list-disc pl-5">{stripeDetails.requirementsDue.map((requirement) => <li key={requirement}>{requirement}</li>)}</ul></dd></div> : null}
            </dl>
          ) : null}
          {link ? (
            <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58]">
              {t("openStripeOnboarding")}
            </a>
          ) : null}
        </div>
      )}
      <ConfirmationDialog
        open={confirmAction !== null}
        title={t(confirmAction === "refresh" ? "stripeConnectRefreshConfirmTitle" : "stripeConnectConfirmTitle")}
        description={t(confirmAction === "refresh" ? "stripeConnectRefreshConfirmDescription" : "stripeConnectConfirmDescription", { country: country || t("merchantTaxProfileNotProvided") })}
        confirmLabel={t(confirmAction === "refresh" ? "stripeConnectRefreshConfirm" : "stripeConnectConfirm")}
        cancelLabel={t("cancelEdit")}
        pending={connectMutation.isPending || refreshMutation.isPending}
        error={confirmError}
        onCancel={() => setConfirmAction(null)}
        onConfirm={confirmGatewayAction}
      />
    </section>
  );
}
