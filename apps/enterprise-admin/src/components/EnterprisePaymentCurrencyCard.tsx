"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listCurrencies, getEnterpriseCurrencies, updateEnterpriseCurrencies, type SettlementConfigResponse } from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";
import { useTranslation } from "react-i18next";

import { hasEnterpriseFinanceScope } from "../lib/enterprise-refunds-invoices";
import {
  assertEnterpriseCurrencyScope,
  enterpriseCurrencySettingsQueryKey,
  ENTERPRISE_SUPPORTED_CURRENCY_QUERY_KEY,
  getEnterpriseCurrencyErrorKey,
} from "../lib/enterprise-currencies";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;

interface CurrencyDraft {
  scopeKey: string;
  allActive: boolean;
  allowedCurrencies: string[];
  settlementCurrency: string;
}

export default function EnterprisePaymentCurrencyCard({
  accountId,
  tenantId,
  enterpriseId,
  settlementConfig = null,
}: {
  accountId: string | null;
  tenantId: string | null;
  enterpriseId: string;
  settlementConfig?: SettlementConfigResponse | null;
}) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const queryClient = useQueryClient();
  const enabled = hasEnterpriseFinanceScope(accountId, tenantId, enterpriseId);
  const currenciesQuery = useQuery({
    queryKey: ENTERPRISE_SUPPORTED_CURRENCY_QUERY_KEY,
    queryFn: () => listCurrencies(REQUEST_OPTIONS),
    enabled,
    retry: false,
    staleTime: 30_000,
  });
  const enterpriseQuery = useQuery({
    queryKey: enterpriseCurrencySettingsQueryKey(tenantId, enterpriseId),
    queryFn: async () => {
      if (!tenantId) throw new Error(t("tenantUnavailable"));
      return assertEnterpriseCurrencyScope(await getEnterpriseCurrencies(enterpriseId, REQUEST_OPTIONS), enterpriseId, tenantId);
    },
    enabled,
    retry: false,
    staleTime: 30_000,
  });
  const activeCurrencies = useMemo(
    () => currenciesQuery.data?.items.filter((currency) => currency.is_active) ?? [],
    [currenciesQuery.data],
  );
  const activeCurrencyCodes = useMemo(() => activeCurrencies.map((currency) => currency.code), [activeCurrencies]);
  const scopeKey = `${accountId ?? ""}:${tenantId ?? ""}:${enterpriseId}`;
  const [storedDraft, setStoredDraft] = useState<CurrencyDraft | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const settings = enterpriseQuery.data;
  const draft = storedDraft?.scopeKey === scopeKey
    ? storedDraft
    : settings
      ? {
          scopeKey,
          allActive: !settings.allowed_currencies?.length,
          allowedCurrencies: [...(settings.allowed_currencies ?? [])],
          settlementCurrency: settings.settlement_currency,
        }
      : null;

  const mutation = useMutation({
    mutationFn: async () => {
      if (!enabled || !tenantId || !draft) throw new Error(t("tenantUnavailable"));
      const allowed = draft.allActive ? null : draft.allowedCurrencies;
      return assertEnterpriseCurrencyScope(
        await updateEnterpriseCurrencies(
          enterpriseId,
          { allowed_currencies: allowed, settlement_currency: draft.settlementCurrency },
          REQUEST_OPTIONS,
        ),
        enterpriseId,
        tenantId,
      );
    },
    onSuccess: (updated) => {
      setStoredDraft({
        scopeKey,
        allActive: !updated.allowed_currencies?.length,
        allowedCurrencies: [...(updated.allowed_currencies ?? [])],
        settlementCurrency: updated.settlement_currency,
      });
      setConfirmOpen(false);
      void queryClient.invalidateQueries({ queryKey: enterpriseCurrencySettingsQueryKey(tenantId, enterpriseId) });
    },
  });

  const hasCurrencySelection = Boolean(draft && (draft.allActive || draft.allowedCurrencies.length > 0));
  const settlementIsActive = Boolean(draft && activeCurrencyCodes.includes(draft.settlementCurrency));
  const inactiveAllowedCurrencies = draft?.allowedCurrencies.filter((code) => !activeCurrencyCodes.includes(code)) ?? [];
  const canSave = enabled && Boolean(draft) && hasCurrencySelection && settlementIsActive && inactiveAllowedCurrencies.length === 0 && !mutation.isPending;
  const allowedSummary = draft
    ? draft.allActive ? t("allActiveCurrencies") : draft.allowedCurrencies.join(", ") || t("noValue")
    : t("noValue");
  const updateDraft = (next: CurrencyDraft) => {
    mutation.reset();
    setConfirmOpen(false);
    setStoredDraft(next);
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="enterprise-payment-currency-title">
      <h2 id="enterprise-payment-currency-title" className="text-base font-bold text-[#06201c]">{t("paymentCurrencyTitle") ?? "Payment & Currency"}</h2>
      <p className="mt-1 text-sm text-[#52736a]">{t("paymentCurrencyDescription")}</p>
      {!enabled ? <p className="mt-4 text-sm text-[#b42318]" role="alert">{t("tenantUnavailable")}</p> : null}
      {enabled && (enterpriseQuery.isPending || currenciesQuery.isPending) ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("paymentCurrencyLoading")}</p> : null}
      {enabled && (enterpriseQuery.isError || currenciesQuery.isError) ? (
        <p className="mt-4 text-sm text-[#b42318]" role="alert">
          {t(getEnterpriseCurrencyErrorKey(enterpriseQuery.error ?? currenciesQuery.error))}
        </p>
      ) : null}
      {enterpriseQuery.data ? (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="text-xs font-semibold text-[#52736a]">{t("baseCurrency")}</dt><dd className="mt-1 text-sm font-medium text-[#06201c]">{enterpriseQuery.data.base_currency || t("noValue")}</dd></div>
            <div><dt className="text-xs font-semibold text-[#52736a]">{t("bankCurrency")}</dt><dd className="mt-1 text-sm font-medium text-[#06201c]">{settlementConfig?.bank_currency || t("noValue")}</dd></div>
            <div><dt className="text-xs font-semibold text-[#52736a]">{t("payoutMatchesBaseCurrency")}</dt><dd className="mt-1 text-sm font-medium text-[#06201c]">{settlementConfig?.payout_matches_base_currency === null || settlementConfig?.payout_matches_base_currency === undefined ? t("noValue") : t(settlementConfig.payout_matches_base_currency ? "yes" : "no")}</dd></div>
            <div><dt className="text-xs font-semibold text-[#52736a]">{t("payoutAccountConfigured")}</dt><dd className="mt-1 text-sm font-medium text-[#06201c]">{settlementConfig?.payout_account_configured === undefined ? t("noValue") : t(settlementConfig.payout_account_configured ? "configured" : "notConfigured")}</dd></div>
          </dl>
          {settlementConfig?.payout_matches_base_currency === false ? <p role="status" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{t("payoutCurrencyMismatch")}</p> : null}
        </>
      ) : null}
      {draft && currenciesQuery.data ? (
        <div className="mt-4 space-y-4">
          <fieldset className="rounded-xl border border-[#edf3f0] p-3">
            <legend className="px-1 text-sm font-semibold text-[#31594d]">{t("allowedCurrencies")}</legend>
            <p className="mb-3 text-xs font-normal text-[#52736a]">{t("allowedCurrenciesHelper")}</p>
            <label className="flex items-center gap-2 text-sm text-[#31594d]">
              <input
                type="checkbox"
                checked={draft.allActive}
                onChange={(event) => updateDraft({
                  ...draft,
                  allActive: event.target.checked,
                  allowedCurrencies: event.target.checked ? [] : [...activeCurrencyCodes],
                })}
              />
              {t("allActiveCurrencies")}
            </label>
            {!draft.allActive ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {activeCurrencies.map((currency) => (
                  <label key={currency.code} className="flex items-center gap-2 text-sm text-[#31594d]">
                    <input
                      type="checkbox"
                      checked={draft.allowedCurrencies.includes(currency.code)}
                      onChange={(event) => updateDraft({
                        ...draft,
                        allActive: false,
                        allowedCurrencies: event.target.checked
                          ? [...new Set([...draft.allowedCurrencies, currency.code])]
                          : draft.allowedCurrencies.filter((code) => code !== currency.code),
                      })}
                    />
                    {currency.code} — {currency.name}
                  </label>
                ))}
                {draft.allowedCurrencies.filter((code) => !activeCurrencyCodes.includes(code)).map((code) => (
                  <label key={code} className="flex items-center gap-2 text-sm text-[#8a5300]">
                    <input
                      type="checkbox"
                      checked
                      onChange={() => updateDraft({ ...draft, allowedCurrencies: draft.allowedCurrencies.filter((item) => item !== code) })}
                    />
                    {code} — {t("inactiveCurrency")}
                  </label>
                ))}
              </div>
            ) : null}
            {!hasCurrencySelection ? <p className="mt-2 text-xs text-[#b42318]">{t("currencySelectionRequired")}</p> : null}
            {inactiveAllowedCurrencies.length > 0 ? <p className="mt-2 text-xs text-[#b42318]" role="alert">{t("inactiveAllowedCurrenciesWarning", { currencies: inactiveAllowedCurrencies.join(", ") })}</p> : null}
          </fieldset>
          <label className="block text-sm font-semibold text-[#31594d]">
            {t("settlementCurrency")}
            <select
              value={draft.settlementCurrency}
              onChange={(event) => updateDraft({ ...draft, settlementCurrency: event.target.value })}
              className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm sm:max-w-sm"
            >
              {!activeCurrencyCodes.includes(draft.settlementCurrency) ? <option value={draft.settlementCurrency}>{draft.settlementCurrency} — {t("inactiveCurrency")}</option> : null}
              {activeCurrencies.map((currency) => <option key={currency.code} value={currency.code}>{currency.code} — {currency.name}</option>)}
            </select>
            {!settlementIsActive ? <span className="mt-1 block text-xs font-normal text-[#b42318]">{t("settlementCurrencyMustBeActive")}</span> : null}
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("enterpriseSettlementCurrencyHelper")}</span>
          </label>
          <button type="button" disabled={!canSave} onClick={() => setConfirmOpen(true)} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {mutation.isPending ? t("saving") : t("savePaymentCurrency")}
          </button>
          {mutation.isError && !confirmOpen ? <p className="text-sm text-[#b42318]" role="alert">{t(getEnterpriseCurrencyErrorKey(mutation.error))}</p> : null}
          {mutation.isSuccess ? <p className="text-sm font-medium text-[#167550]" role="status">{t("paymentCurrencySaved")}</p> : null}
        </div>
      ) : null}
      <ConfirmationDialog
        open={confirmOpen}
        title={t("paymentCurrencyConfirmTitle")}
        description={t("paymentCurrencyConfirmDescription", {
          allowedCurrencies: allowedSummary,
          settlementCurrency: draft?.settlementCurrency ?? t("noValue"),
        })}
        confirmLabel={t("savePaymentCurrency")}
        cancelLabel={t("cancelEdit")}
        pending={mutation.isPending}
        error={mutation.isError ? t(getEnterpriseCurrencyErrorKey(mutation.error)) : null}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => { if (canSave) mutation.mutate(); }}
      />
    </section>
  );
}