"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CommerceApiError, getPaymentPolicy, listCurrencies, updateSettlementConfig, type SettlementConfigResponse } from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { enterpriseFinanceAmount, enterpriseFinanceDate } from "../lib/enterprise-refunds-invoices";
import { ENTERPRISE_BILLING_POLICY_QUERY_KEY } from "../lib/enterprise-gateway-connection";
import {
  ENTERPRISE_SETTLEMENT_GATEWAYS,
  buildSettlementConfigUpdatePayload,
  createSettlementConfigFormState,
  validateSettlementConfigForm,
  type SettlementConfigFormState,
} from "../lib/enterprise-settlements";
import { FinanceRecordError } from "./EnterpriseFinanceRecordStates";
import EnterpriseSettlementConfigForm from "./EnterpriseSettlementConfigForm";
import type { EnterpriseSelectOption } from "./EnterpriseSearchableSelectField";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;

export interface EnterpriseSettlementConfigCardProps {
  config: SettlementConfigResponse | null;
  configQueryKey: readonly unknown[];
  isPending: boolean;
  isError: boolean;
  error: unknown;
  hasDataWithoutMatch: boolean;
  onRetry: () => void;
}

function formatPayoutAccountSummary(account: SettlementConfigResponse["payout_account"], fallback: string): string {
  if (!account) return fallback;
  const bank = typeof account.bank_name === "string" ? account.bank_name.trim() : "";
  const last4 = typeof account.account_last4 === "string" ? account.account_last4.trim() : "";
  if (bank && last4) return `${bank} (•••• ${last4})`;
  if (last4) return `•••• ${last4}`;
  if (bank) return bank;
  return fallback;
}

export default function EnterpriseSettlementConfigCard({
  config,
  configQueryKey,
  isPending,
  isError,
  error,
  hasDataWithoutMatch,
  onRetry,
}: EnterpriseSettlementConfigCardProps) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<SettlementConfigFormState | null>(null);
  const [pendingPayload, setPendingPayload] = useState<ReturnType<typeof buildSettlementConfigUpdatePayload> | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const billingPolicyQuery = useQuery({
    queryKey: ENTERPRISE_BILLING_POLICY_QUERY_KEY,
    queryFn: () => getPaymentPolicy(REQUEST_OPTIONS),
    enabled: isEditing,
    retry: false,
    staleTime: 30_000,
  });
  const currenciesQuery = useQuery({
    queryKey: ["enterprise-commerce", "currencies"],
    queryFn: () => listCurrencies(REQUEST_OPTIONS),
    enabled: isEditing,
    retry: false,
    staleTime: 30_000,
  });
  const activeCurrencies = currenciesQuery.data?.items.filter((currency) => currency.is_active) ?? [];
  const currencyIsActive = Boolean(form && activeCurrencies.some((currency) => currency.code === form.currency));
  const currencyOptions: readonly EnterpriseSelectOption[] = [
    ...(form && !currencyIsActive ? [{ value: form.currency, label: `${form.currency} — ${t("inactiveCurrency")}` }] : []),
    ...activeCurrencies.map((currency) => ({
      value: currency.code,
      label: `${currency.code} — ${currency.name}`,
      keywords: [currency.name],
    })),
  ];
  const gatewayOptions: readonly EnterpriseSelectOption[] = [
    { value: "", label: t("platformDefaultGatewayOption") },
    ...ENTERPRISE_SETTLEMENT_GATEWAYS.map((gateway) => ({
      value: gateway,
      label: t(`gatewayOptions.${gateway}`),
    })),
  ];
  const canSelectGateway = !billingPolicyQuery.isError && billingPolicyQuery.data?.enterprise_gateway_selection === true;

  const saveMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof buildSettlementConfigUpdatePayload>) =>
      updateSettlementConfig(payload, REQUEST_OPTIONS),
    onSuccess: (updated) => {
      queryClient.setQueryData(configQueryKey, updated);
      setIsEditing(false);
      setForm(null);
      setPendingPayload(null);
      setValidationError(null);
      setSavedNotice(t("settlementConfigSaved"));
    },
  });

  const startEditing = () => {
    if (!config) return;
    setSavedNotice(null);
    setValidationError(null);
    setPendingPayload(null);
    saveMutation.reset();
    setForm(createSettlementConfigFormState(config));
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setForm(null);
    setPendingPayload(null);
    setValidationError(null);
    saveMutation.reset();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;
    if (!currencyIsActive) {
      setValidationError(t("settlementCurrencyMustBeActive"));
      return;
    }
    const clientError = validateSettlementConfigForm(form);
    if (clientError) {
      setValidationError(clientError);
      return;
    }
    setValidationError(null);
    setPendingPayload(buildSettlementConfigUpdatePayload(form, { includePaymentGateway: canSelectGateway }));
  };
  const confirmSave = () => {
    if (pendingPayload) saveMutation.mutate(pendingPayload);
  };
  const scheduleLabel = form
    ? t(form.schedule === "weekly" ? "scheduleWeekly" : form.schedule === "monthly" ? "scheduleMonthly" : "scheduleDaily")
    : "";
  const payoutAccountSummary = form
    ? formatPayoutAccountSummary({ bank_name: form.bankName, account_last4: form.accountLast4 }, t("noValue"))
    : "";
  const payoutRoutingSummary = form
    ? [form.ifsc, form.routing, form.swift].filter((value) => value.trim()).join(" / ") || t("noValue")
    : "";
  const gatewaySelectionLabel = canSelectGateway && form
    ? form.paymentGateway
      ? t(`gatewayOptions.${form.paymentGateway}`)
      : t("platformDefaultGatewayOption")
    : t("gatewaySelectionLocked");
  const nettingLabel = (value: boolean | null | undefined) => value === null || value === undefined
    ? t("netByCurrencyFollowsPolicy")
    : t(value ? "netByCurrencyEnabled" : "netByCurrencyDisabled");

  const apiErrorMessage = saveMutation.error instanceof CommerceApiError
    ? saveMutation.error.message
    : saveMutation.error instanceof Error
      ? saveMutation.error.message
      : null;

  return (
    <section aria-labelledby="enterprise-settlement-config-heading" className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="enterprise-settlement-config-heading" className="text-base font-bold text-[#06201c]">{t("settlementConfiguration")}</h2>
          <p className="mt-1 text-sm text-[#52736a]">{t("settlementConfigScope")}</p>
        </div>
        {config && !isEditing ? (
          <button
            type="button"
            onClick={startEditing}
            className="rounded-full border border-[#1f6a58] px-4 py-2 text-sm font-bold text-[#1f6a58] hover:bg-[#f4faf7]"
          >
            {t("editSettlementConfig")}
          </button>
        ) : null}
        {config && !isEditing ? <section className="mt-4 rounded-xl border border-[#edf3f0] bg-[#fbfdfc] p-4" aria-labelledby="buyer-platform-service-fee-heading">
          <h3 id="buyer-platform-service-fee-heading" className="text-sm font-bold text-[#06201c]">{t("buyerPlatformServiceFee")}</h3>
          <p className="mt-1 text-xs text-[#52736a]">{t("buyerPlatformServiceFeeReadOnly")}</p>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              [t("buyerServiceFeeEnabled"), config.effective_buyer_service_fee_enabled === undefined ? t("noValue") : t(config.effective_buyer_service_fee_enabled ? "yes" : "no")],
              [t("buyerServiceFeePercent"), config.effective_buyer_service_fee_percent === undefined ? t("noValue") : `${config.effective_buyer_service_fee_percent}%`],
              [t("buyerServiceFeeFixed"), config.effective_buyer_service_fee_fixed === undefined ? t("noValue") : enterpriseFinanceAmount(config.effective_buyer_service_fee_fixed, config.effective_buyer_service_fee_currency ?? config.currency)],
              [t("buyerServiceFeeLabel"), config.effective_buyer_service_fee_label ?? t("noValue")],
              [t("buyerServiceFeeTaxable"), config.buyer_service_fee_taxable === undefined ? t("noValue") : t(config.buyer_service_fee_taxable ? "yes" : "no")],
            ].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 text-sm font-medium text-[#06201c]">{value}</dd></div>)}
          </dl>
        </section> : null}
      </div>

      {savedNotice ? (
        <p role="status" className="mt-3 rounded-xl border border-[#bce8d1] bg-[#effaf4] px-4 py-2.5 text-sm font-medium text-[#167550]">
          {savedNotice}
        </p>
      ) : null}
      {isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("loading")}</p> : null}
      {isError ? <div className="mt-3"><FinanceRecordError error={error} onRetry={onRetry} /></div> : null}
      {hasDataWithoutMatch ? <p role="alert" className="mt-3 text-sm text-[#8f3b2f]">{t("settlementConfigScopeMismatch")}</p> : null}

      {config && !isEditing ? (
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            [t("schedule"), config.schedule],
            [t("weekday"), config.weekday],
            [t("monthDay"), config.month_day],
            [t("currency"), config.currency],
            [t("baseCurrency"), config.base_currency ?? t("noValue")],
            [t("bankCurrency"), config.bank_currency ?? t("noValue")],
            [t("payoutMatchesBaseCurrency"), config.payout_matches_base_currency === null || config.payout_matches_base_currency === undefined ? t("noValue") : t(config.payout_matches_base_currency ? "yes" : "no")],
            [t("payoutAccountConfigured"), config.payout_account_configured === undefined ? t("noValue") : t(config.payout_account_configured ? "configured" : "notConfigured")],
            [t("commission"), config.effective_commission_percent ?? t("noValue")],
            [t("fixedFees"), enterpriseFinanceAmount(config.fixed_fee, config.currency)],
            [t("enterpriseNetByCurrency"), nettingLabel(config.net_by_currency)],
            [t("effectiveNetByCurrency"), nettingLabel(config.effective_net_by_currency)],
            [t("minimumPayout"), enterpriseFinanceAmount(config.min_payout, config.currency)],
            [t("holdStatus"), config.hold ? t("onHold") : t("notOnHold")],
            [t("payoutAccount"), formatPayoutAccountSummary(config.payout_account, t("noValue"))],
            [t("lastRun"), enterpriseFinanceDate(config.last_run_at)],
            [t("updated"), enterpriseFinanceDate(config.updated_at)],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <dt className="text-xs font-semibold text-[#52736a]">{label}</dt>
              <dd className="mt-1 text-sm font-medium text-[#06201c]">{String(value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {config && !isEditing && config.payout_matches_base_currency === false ? (
        <p role="status" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{t("payoutCurrencyMismatch")}</p>
      ) : null}

      {config && isEditing && form ? (
        <EnterpriseSettlementConfigForm
          form={form}
          setForm={setForm}
          validationError={validationError}
          apiErrorMessage={pendingPayload ? null : apiErrorMessage}
          isSaving={saveMutation.isPending}
          currencyOptions={currencyOptions}
          gatewayOptions={gatewayOptions}
          canSelectGateway={canSelectGateway}
          gatewayPolicyLoading={billingPolicyQuery.isPending}
          gatewayPolicyError={billingPolicyQuery.isError}
          currencyIsActive={currencyIsActive}
          currenciesLoading={currenciesQuery.isPending}
          currenciesError={currenciesQuery.error instanceof Error ? currenciesQuery.error.message : null}
          onRetryCurrencies={() => void currenciesQuery.refetch()}
          onSubmit={handleSubmit}
          onCancel={cancelEditing}
        />
      ) : null}
      <ConfirmationDialog
        open={pendingPayload !== null}
        title={t("settlementConfigConfirmTitle")}
        description={t("settlementConfigConfirmDescription", {
          schedule: scheduleLabel,
          currency: form?.currency ?? "",
          gateway: gatewaySelectionLabel,
          minimumPayout: form?.minPayout ? `${form.minPayout} ${form.currency}` : t("noValue"),
          payoutAccount: payoutAccountSummary,
          accountHolder: form?.holder.trim() || t("noValue"),
          routing: payoutRoutingSummary,
        })}
        confirmLabel={t("saveSettlementConfig")}
        cancelLabel={t("cancelEdit")}
        pending={saveMutation.isPending}
        error={apiErrorMessage}
        onCancel={() => setPendingPayload(null)}
        onConfirm={confirmSave}
      />
      <p className="mt-4 text-xs text-[#52736a]">{t("settlementReadOnlyNotice")}</p>
    </section>
  );
}