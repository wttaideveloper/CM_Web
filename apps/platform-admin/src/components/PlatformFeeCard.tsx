"use client";

import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog } from "@ihp/ui";

import {
  getPaymentPolicy,
  getSettlementConfig,
  updatePlatformSettlementConfig,
  type PlatformSettlementConfigUpdatePayload,
  type SettlementConfigResponse,
} from "@ihp/commerce";
import { platformCommerceRequest } from "../lib/platform-commerce-client";
import {
  getSettlementNettingLabelKey,
  getSettlementGatewayPresentation,
} from "./platform-settlements-live";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";

const CARD_CLASS_NAME = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";
const GATEWAY_IDS: readonly NonNullable<SettlementConfigResponse["effective_payment_gateway"]>[] = [
  "stripe",
  "razorpay",
  "paypal",
  "plaid",
  "test",
];

type PaymentGatewaySelection = NonNullable<SettlementConfigResponse["effective_payment_gateway"]> | "";

function isPaymentGateway(value: string): value is NonNullable<SettlementConfigResponse["effective_payment_gateway"]> {
  return GATEWAY_IDS.some((gateway) => gateway === value);
}

/** Edits enterprise fee and hold settings while showing the effective payment gateway policy. */
export function PlatformFeeCard() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const tenantsQuery = usePlatformEnterpriseTenants();
  const [tenantId, setTenantId] = useState("");
  const [commission, setCommission] = useState("");
  const [fixedFee, setFixedFee] = useState("");
  const [hold, setHold] = useState(false);
  const [netByCurrency, setNetByCurrency] = useState<boolean | null>(null);
  const [paymentGateway, setPaymentGateway] = useState<PaymentGatewaySelection>("");
  const [loaded, setLoaded] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const gatewayGuidanceId = useId();
  const enterpriseOptions: readonly SearchableSelectOption[] = [
    { value: "", label: t("commerceSettlements.pickEnterprise") },
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({ value: tenant.id, label: tenant.name, keywords: [tenant.id] })),
  ];
  const configQuery = useQuery({
    queryKey: ["platform-commerce", "settlements", "config", tenantId.trim()],
    queryFn: () => getSettlementConfig({ tenant_id: tenantId.trim() }, platformCommerceRequest),
    enabled: Boolean(tenantId.trim()),
    retry: false,
    staleTime: 30_000,
  });
  const billingPolicyQuery = useQuery({
    queryKey: ["platform-commerce", "billing-policy"],
    queryFn: () => getPaymentPolicy(platformCommerceRequest),
    enabled: Boolean(tenantId.trim()),
    retry: false,
    staleTime: 30_000,
  });
  const gatewayOptions: readonly SearchableSelectOption[] = [
    { value: "", label: t("commerceSettlements.platformDefaultOption") },
    ...GATEWAY_IDS.map((gateway) => ({
      value: gateway,
      label: t(`commerceSettlements.${gatewayLabelKey(gateway)}`),
    })),
  ];
  const gatewayPresentation = configQuery.data
    ? getSettlementGatewayPresentation(billingPolicyQuery.data, configQuery.data)
    : undefined;
  const platformGatewayLabel = gatewayPresentation?.platformGatewayLabelKey
    ? t(`commerceSettlements.${gatewayPresentation.platformGatewayLabelKey}`)
    : t("commerceSettlements.gatewayNotAvailable");
  const gatewayGuidance = billingPolicyQuery.isError
    ? t("commerceSettlements.gatewayPolicyUnavailable")
    : billingPolicyQuery.isPending && tenantId
      ? t("commerceSettlements.checkingGatewayPolicy")
      : gatewayPresentation?.isPlatformControlled
        ? t("commerceSettlements.platformControlledWarning", { platformGateway: platformGatewayLabel })
        : null;
  const gatewayOptionsSource = gatewayPresentation?.sourceLabelKey
    ? t(`commerceSettlements.${gatewayPresentation.sourceLabelKey}`)
    : t("commerceSettlements.gatewayNotAvailable");
  const effectiveGateway = gatewayPresentation?.effectiveGatewayLabelKey
    ? t(`commerceSettlements.${gatewayPresentation.effectiveGatewayLabelKey}`)
    : t("commerceSettlements.gatewayNotAvailable");

  const createUpdatePayload = (): PlatformSettlementConfigUpdatePayload | string => {
    const payload: PlatformSettlementConfigUpdatePayload = {
      hold,
      net_by_currency: netByCurrency,
      payment_gateway: paymentGateway || null,
    };
    const trimmedCommission = commission.trim();
    const trimmedFixedFee = fixedFee.trim();
    if (trimmedCommission) {
      if (!/^[0-9]+(\.[0-9]+)?$/.test(trimmedCommission) || Number(trimmedCommission) > 100) {
        return t("commerceSettlements.invalidCommission");
      }
      payload.commission_percent = trimmedCommission;
    } else {
      payload.commission_percent = null;
    }
    if (!trimmedFixedFee) return t("commerceSettlements.invalidFixedFeeRequired");
    if (!/^\d+(?:\.\d{1,2})?$/.test(trimmedFixedFee)) {
      return t("commerceSettlements.invalidFixedFee");
    }
    payload.fixed_fee = trimmedFixedFee;
    return payload;
  };
  const mutation = useMutation({
    mutationFn: () => {
      const payload = createUpdatePayload();
      if (typeof payload === "string") throw new Error(payload);
      return updatePlatformSettlementConfig(tenantId, payload, platformCommerceRequest);
    },
    onSuccess: async () => {
      setConfirmSave(false);
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "settlements", "config", tenantId.trim()] });
    },
  });

  const loadConfig = () => {
    const config = configQuery.data;
    if (!config) return;
    setCommission(config.commission_percent?.trim() ?? "");
    setFixedFee(config.fixed_fee?.trim() || "0.00");
    setHold(config.hold);
    setNetByCurrency(config.net_by_currency ?? null);
    const gateway = config.payment_gateway ?? "";
    setPaymentGateway(isPaymentGateway(gateway) ? gateway : "");
    setLoaded(true);
    setValidationError(null);
    mutation.reset();
  };
  const requestSave = () => {
    const payload = createUpdatePayload();
    if (typeof payload === "string") {
      setValidationError(payload);
      return;
    }
    setValidationError(null);
    mutation.reset();
    setConfirmSave(true);
  };
  const handleEnterpriseChange = (value: string) => {
    setTenantId(value);
    setLoaded(false);
    setConfirmSave(false);
    setValidationError(null);
    mutation.reset();
  };
  const selectedGateway = gatewayOptions.find((option) => option.value === paymentGateway)?.label
    ?? t("commerceSettlements.gatewayNotAvailable");
  const selectedEnterprise = tenantsQuery.data?.items.find((tenant) => tenant.id === tenantId)?.name
    ?? t("commerceSettlements.notSupplied");
  const confirmationSummary = t("commerceSettlements.platformFeeConfirmSummary", {
    enterprise: selectedEnterprise,
    commission: commission.trim() || t("commerceSettlements.notSupplied"),
    fixedFee: fixedFee.trim() || t("commerceSettlements.notSupplied"),
    hold: t(hold ? "commerceSettlements.yes" : "commerceSettlements.no"),
    netting: t(`commerceSettlements.${getSettlementNettingLabelKey(netByCurrency)}`),
    selectedGateway,
    effectiveGateway,
    gatewaySource: gatewayOptionsSource,
  });

  return (
    <section className={CARD_CLASS_NAME} aria-labelledby="platform-fee-title">
      <h2 id="platform-fee-title" className="text-lg font-bold text-[#06201c]">{t("commerceSettlements.platformFeeTitle")}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold text-[#31594d]">
          {t("commerceSettlements.enterprise")}
          <SearchableSelectField value={tenantId} options={enterpriseOptions} placeholder={t("commerceSettlements.searchEnterprises")} onChange={handleEnterpriseChange} descriptionId="platform-fee-enterprise-help" />
          <span id="platform-fee-enterprise-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("commerceSettlements.platformFeeEnterpriseHelp")}</span>
        </label>
        <div className="pt-1 sm:pt-6">
          <button type="button" disabled={!tenantId || !configQuery.data} onClick={loadConfig} className="w-full rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-45 sm:w-auto">
            {t("commerceSettlements.loadConfig")}
          </button>
          <p className="mt-1 text-xs text-[#52736a]">{t("commerceSettlements.loadConfigHelp")}</p>
        </div>
      </div>
      {tenantId && configQuery.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("commerceSettlements.loadingConfig")}</p> : null}
      {tenantId && configQuery.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{configQuery.error instanceof Error ? configQuery.error.message : t("commerceSettlements.configUnavailable")} <button type="button" onClick={() => void configQuery.refetch()} className="font-semibold underline">{t("commerceSettlements.retry")}</button></p> : null}
      {loaded ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <dl className="grid gap-3 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3 text-sm sm:col-span-2 lg:col-span-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="font-semibold text-[#52736a]">{t("commerceSettlements.baseCurrency")}</dt><dd className="mt-1 text-[#06201c]">{configQuery.data?.base_currency ?? t("commerceSettlements.notSupplied")}</dd></div>
            <div><dt className="font-semibold text-[#52736a]">{t("commerceSettlements.bankCurrency")}</dt><dd className="mt-1 text-[#06201c]">{configQuery.data?.bank_currency ?? t("commerceSettlements.notSupplied")}</dd></div>
            <div><dt className="font-semibold text-[#52736a]">{t("commerceSettlements.payoutMatchesBaseCurrency")}</dt><dd className="mt-1 text-[#06201c]">{configQuery.data?.payout_matches_base_currency == null ? t("commerceSettlements.notSupplied") : t(configQuery.data.payout_matches_base_currency ? "commerceSettlements.yes" : "commerceSettlements.no")}</dd></div>
            <div><dt className="font-semibold text-[#52736a]">{t("commerceSettlements.payoutAccountConfigured")}</dt><dd className="mt-1 text-[#06201c]">{configQuery.data?.payout_account_configured == null ? t("commerceSettlements.notSupplied") : t(configQuery.data.payout_account_configured ? "commerceSettlements.yes" : "commerceSettlements.no")}</dd></div>
            <div><dt className="font-semibold text-[#52736a]">{t("commerceSettlements.effectiveNetByCurrency")}</dt><dd className="mt-1 text-[#06201c]">{t(`commerceSettlements.${getSettlementNettingLabelKey(configQuery.data?.effective_net_by_currency)}`)}</dd></div>
          </dl>
          {configQuery.data?.payout_matches_base_currency === false ? <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 sm:col-span-2 lg:col-span-3">{t("commerceSettlements.payoutCurrencyMismatch")}</p> : null}
          <label className="text-sm font-semibold text-[#31594d]">
            {t("commerceSettlements.netByCurrency")}
            <select
              value={netByCurrency === null ? "default" : String(netByCurrency)}
              onChange={(event) => setNetByCurrency(event.target.value === "default" ? null : event.target.value === "true")}
              className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 font-normal text-[#06201c]"
            >
              <option value="default">{t("commerceSettlements.nettingPlatformDefault")}</option>
              <option value="true">{t("commerceSettlements.nettingPerCurrency")}</option>
              <option value="false">{t("commerceSettlements.nettingInSettlementCurrency")}</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">{t("commerceSettlements.commissionPercent")}<input value={commission} onChange={(event) => setCommission(event.target.value)} placeholder={t("commerceSettlements.commissionPlaceholder")} aria-describedby="platform-fee-commission-help" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c] placeholder:text-[#52736a]" /><span id="platform-fee-commission-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("commerceSettlements.commissionHelper")}</span><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("commerceSettlements.effectiveCommission")}: {configQuery.data?.effective_commission_percent ?? t("commerceSettlements.notSupplied")}</span></label>
          <label className="text-sm font-semibold text-[#31594d]">{t("commerceSettlements.fixedFee")} ({configQuery.data?.currency ?? ""})<input value={fixedFee} onChange={(event) => setFixedFee(event.target.value)} placeholder={t("commerceSettlements.fixedFeePlaceholder")} aria-describedby="platform-fee-fixed-help" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c] placeholder:text-[#52736a]" /><span id="platform-fee-fixed-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("commerceSettlements.fixedFeeHelper")}</span></label>
          <div>
            <label className="text-sm font-semibold text-[#31594d]">{t("commerceSettlements.paymentGateway")}
              <SearchableSelectField value={paymentGateway} options={gatewayOptions} placeholder={t("commerceSettlements.searchGateways")} onChange={(value) => setPaymentGateway(isPaymentGateway(value) ? value : "")} descriptionId={gatewayGuidance ? `${gatewayGuidanceId}-helper ${gatewayGuidanceId}` : `${gatewayGuidanceId}-helper`} />
            </label>
            <p id={`${gatewayGuidanceId}-helper`} className="mt-1 text-xs text-[#52736a]">{t("commerceSettlements.gatewaySelectionHelper")}</p>
            {gatewayGuidance ? <div id={gatewayGuidanceId} role={billingPolicyQuery.isError ? "alert" : "status"} className={`mt-2 rounded-lg border p-3 text-xs ${gatewayPresentation?.isPlatformControlled ? "border-amber-300 bg-amber-50 text-amber-900" : "border-[#e1ebe6] bg-[#f9fcfa] text-[#52736a]"}`}>
              <p>{gatewayGuidance}</p>
              {billingPolicyQuery.isError ? <button type="button" onClick={() => void billingPolicyQuery.refetch()} className="mt-1 font-semibold underline">{t("commerceSettlements.retry")}</button> : null}
            </div> : null}
          </div>
          {gatewayPresentation ? <dl className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3 text-sm sm:col-span-2 lg:col-span-3">
            <div className="flex flex-wrap gap-x-2"><dt className="font-semibold text-[#31594d]">{t("commerceSettlements.effectiveGateway")}:</dt><dd className="text-[#06201c]">{effectiveGateway}</dd></div>
            <div className="mt-1 flex flex-wrap gap-x-2"><dt className="font-semibold text-[#31594d]">{t("commerceSettlements.gatewaySource")}:</dt><dd className="text-[#06201c]">{gatewayOptionsSource}</dd></div>
          </dl> : null}
          <label className="pt-1 text-sm text-[#31594d] sm:pt-6"><span className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={hold} onChange={(event) => setHold(event.target.checked)} aria-describedby="platform-fee-hold-help" /> {t("commerceSettlements.holdPayouts")}</span><span id="platform-fee-hold-help" className="mt-1 block text-xs text-[#52736a]">{t("commerceSettlements.holdPayoutsHelper")}</span></label>
          <div className="flex items-end sm:col-span-2 lg:col-span-1">
            <button type="button" disabled={mutation.isPending} onClick={requestSave} className="w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60 sm:w-auto">
              {mutation.isPending ? t("commerceSettlements.savingConfig") : t("commerceSettlements.saveConfig")}
            </button>
          </div>
        </div>
      ) : null}
      {validationError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{validationError}</p> : null}
      {mutation.isError && !confirmSave ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{t("commerceSettlements.platformFeeSaveFailed")}</p> : null}
      {mutation.isSuccess ? <p className="mt-3 text-sm font-medium text-[#167550]" role="status">{t("commerceSettlements.platformFeeSaved")}</p> : null}
      <ConfirmationDialog
        open={confirmSave}
        title={t("commerceSettlements.platformFeeConfirmTitle")}
        description={confirmationSummary}
        confirmLabel={t("commerceSettlements.platformFeeConfirmSave")}
        cancelLabel={t("commerceSettlements.cancel")}
        pending={mutation.isPending}
        error={mutation.isError ? t("commerceSettlements.platformFeeSaveFailed") : null}
        onCancel={() => setConfirmSave(false)}
        onConfirm={() => mutation.mutate()}
      />
    </section>
  );
}

function gatewayLabelKey(gateway: NonNullable<SettlementConfigResponse["effective_payment_gateway"]>) {
  switch (gateway) {
    case "stripe": return "gatewayStripe";
    case "razorpay": return "gatewayRazorpay";
    case "paypal": return "gatewayPaypal";
    case "plaid": return "gatewayPlaid";
    case "test": return "gatewayTest";
  }
}
