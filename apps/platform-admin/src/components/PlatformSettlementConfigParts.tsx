"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, DateCell, MoneyCell, ShortId } from "@ihp/ui";

import {
  CommerceApiError,
  getSettlementConfig,
  runSettlements,
  type SettlementConfigResponse,
} from "@ihp/commerce";
import { platformCommerceRequest } from "../lib/platform-commerce-client";
import {
  formatSettlementPercentage,
  getPayoutAccountDisplay,
  getSettlementNettingLabelKey,
  getSettlementGatewayPresentation,
  getSettlementScheduleLabelKey,
  getSettlementWeekdayLabelKey,
  isSettlementTenantId,
  parseSettlementRunResult,
  settlementConfigMatchesTenant,
  settlementErrorKey,
  type SettlementRunResult,
} from "./platform-settlements-live";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";

export { PlatformFeeCard } from "./PlatformFeeCard";

const card = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";

export function SettlementError({ error, retry, busy, label }: { error: unknown; retry: () => void; busy: boolean; label: string }) {
  const { t } = useTranslation("platform");
  const status = error instanceof CommerceApiError ? error.status : undefined;
  return (
    <div className="mt-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4" role="alert">
      <p className="text-sm font-semibold text-[#b42318]">{t("commerceSettlements.couldNotLoad", { label })}</p>
      <p className="mt-1 text-sm text-[#7f2922]">{t(`commerceSettlements.${settlementErrorKey(status)}`)}</p>
      <button type="button" onClick={retry} disabled={busy} className="mt-3 rounded-full border border-[#e7b8b2] px-3 py-1.5 text-xs font-semibold text-[#b42318] disabled:cursor-not-allowed disabled:opacity-60">
        {busy ? t("commerceSettlements.retrying") : t("commerceSettlements.retry")}
      </button>
    </div>
  );
}

/** Loads settlement configuration only for the selected, validated enterprise. */
export function SettlementConfiguration({ tenantId, tenantName }: { tenantId: string; tenantName?: string }) {
  const { t } = useTranslation("platform");
  const validTenant = isSettlementTenantId(tenantId);
  const query = useQuery({
    queryKey: ["platform-commerce", "settlements", "config", tenantId.trim()],
    queryFn: () => getSettlementConfig({ tenant_id: tenantId.trim() }, platformCommerceRequest),
    enabled: validTenant,
    retry: false,
    staleTime: 30_000,
  });
  const matchingConfig = query.data && settlementConfigMatchesTenant(query.data, tenantId) ? query.data : undefined;
  return (
    <section className={card} aria-labelledby="settlement-config-title" aria-busy={query.isFetching}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="settlement-config-title" className="text-lg font-bold text-[#06201c]">{t("commerceSettlements.configTitle")}</h2>
          <p className="mt-1 text-sm text-[#52736a]">{t("commerceSettlements.configDescription")}</p>
        </div>
        <span className="rounded-full bg-[#f1f5f3] px-3 py-1 text-xs font-bold text-[#31594d]">{t("commerceSettlements.currentSettings")}</span>
      </div>
      {!validTenant ? <p className="mt-4 rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] p-4 text-sm text-[#52736a]">{t("commerceSettlements.chooseEnterpriseForConfig")}</p> : null}
      {validTenant && query.isPending ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("commerceSettlements.loadingConfig")}</p> : null}
      {validTenant && query.isError ? <SettlementError error={query.error} retry={() => void query.refetch()} busy={query.isFetching} label={t("commerceSettlements.configTitle")} /> : null}
      {validTenant && query.data && !matchingConfig ? <p className="mt-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#9c2f24]" role="alert">{t("commerceSettlements.configScopeMismatch")}</p> : null}
      {matchingConfig ? <SettlementConfigData config={matchingConfig} tenantName={tenantName} /> : null}
    </section>
  );
}

/** Presents settlement configuration using human-readable and locale-formatted values. */
export function SettlementConfigData({ config, tenantName }: { config: SettlementConfigResponse; tenantName?: string }) {
  const { t } = useTranslation("platform");
  const missing = t("commerceSettlements.notSupplied");
  const account = config.payout_account_configured === true
    ? t("commerceSettlements.payoutAccountWithheld")
    : config.payout_account_configured === false
      ? missing
      : getPayoutAccountDisplay(config) === "withheld" ? t("commerceSettlements.payoutAccountWithheld") : missing;
  const gateway = getSettlementGatewayPresentation(undefined, config);
  const scheduleKey = getSettlementScheduleLabelKey(config.schedule);
  const isWeekly = config.schedule === "weekly";
  const isMonthly = config.schedule === "monthly";
  const values: readonly { label: string; value: ReactNode }[] = [
    { label: t("commerceSettlements.enterprise"), value: tenantName?.trim() || t("commerceSettlements.enterpriseNameUnavailable") },
    { label: t("commerceSettlements.tenantId"), value: <ShortId value={config.tenant_id} /> },
    { label: t("commerceSettlements.frequency"), value: scheduleKey ? t(`commerceSettlements.${scheduleKey}`) : t("commerceSettlements.unknownSchedule") },
    ...(isWeekly ? [{
      label: t("commerceSettlements.weekday"),
      value: (() => {
        const weekdayKey = getSettlementWeekdayLabelKey(config.weekday);
        return weekdayKey ? t(`commerceSettlements.${weekdayKey}`) : t("commerceSettlements.unknownValue");
      })(),
    }] : []),
    ...(isMonthly ? [{ label: t("commerceSettlements.monthDay"), value: Number.isInteger(config.month_day) && config.month_day >= 1 && config.month_day <= 28 ? t("commerceSettlements.monthDayValue", { day: config.month_day }) : t("commerceSettlements.unknownValue") }] : []),
    { label: t("commerceSettlements.currency"), value: config.currency },
    { label: t("commerceSettlements.baseCurrency"), value: config.base_currency ?? missing },
    { label: t("commerceSettlements.bankCurrency"), value: config.bank_currency ?? missing },
    { label: t("commerceSettlements.payoutMatchesBaseCurrency"), value: config.payout_matches_base_currency == null ? missing : config.payout_matches_base_currency ? t("commerceSettlements.yes") : t("commerceSettlements.no") },
    { label: t("commerceSettlements.payoutAccountConfigured"), value: config.payout_account_configured === undefined ? missing : config.payout_account_configured ? t("commerceSettlements.yes") : t("commerceSettlements.no") },
    { label: t("commerceSettlements.effectiveNetByCurrency"), value: t(`commerceSettlements.${getSettlementNettingLabelKey(config.effective_net_by_currency)}`) },
    { label: t("commerceSettlements.minimumPayout"), value: <MoneyCell value={config.min_payout} currency={config.currency} /> },
    { label: t("commerceSettlements.commission"), value: formatSettlementPercentage(config.commission_percent) ?? t("commerceSettlements.unknownValue") },
    { label: t("commerceSettlements.effectiveCommission"), value: formatSettlementPercentage(config.effective_commission_percent) ?? t("commerceSettlements.unknownValue") },
    { label: t("commerceSettlements.fixedFees"), value: <MoneyCell value={config.fixed_fee} currency={config.currency} /> },
    { label: t("commerceSettlements.holdStatus"), value: config.hold ? t("commerceSettlements.yes") : t("commerceSettlements.no") },
    { label: t("commerceSettlements.payoutAccount"), value: account },
    { label: t("commerceSettlements.lastRun"), value: config.last_run_at ? <DateCell value={config.last_run_at} /> : missing },
    { label: t("commerceSettlements.updatedAt"), value: config.updated_at ? <DateCell value={config.updated_at} /> : missing },
    { label: t("commerceSettlements.effectiveGateway"), value: gateway.effectiveGatewayLabelKey ? t(`commerceSettlements.${gateway.effectiveGatewayLabelKey}`) : missing },
    { label: t("commerceSettlements.gatewaySource"), value: gateway.sourceLabelKey ? t(`commerceSettlements.${gateway.sourceLabelKey}`) : missing },
    { label: t("commerceSettlements.gatewayConfigured"), value: config.payment_gateway_configured === undefined ? missing : config.payment_gateway_configured ? t("commerceSettlements.yes") : t("commerceSettlements.no") },
  ];
  return <>
    <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{values.map(({ label, value }) => <div key={label} className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm text-[#31594d]">{value}</dd></div>)}</dl>
    {config.payout_matches_base_currency === false ? <p role="status" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{t("commerceSettlements.payoutCurrencyMismatch")}</p> : null}
  </>;
}

/** Runs a confirmed dry-run or settlement operation for one enterprise or the eligible scope. */
export function RunSettlementCard() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const tenantsQuery = usePlatformEnterpriseTenants();
  const [tenantId, setTenantId] = useState("");
  const [force, setForce] = useState(false);
  const [dryRun, setDryRun] = useState(false);
  const [result, setResult] = useState<SettlementRunResult | null>(null);
  const [confirmRun, setConfirmRun] = useState(false);
  const enterpriseOptions: SearchableSelectOption[] = [
    { value: "", label: t("commerceSettlements.allDueEnterprises") },
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({ value: tenant.id, label: tenant.name, keywords: [tenant.id] })),
  ];
  const mutation = useMutation({
    mutationFn: async (runOptions: { tenantId: string; force: boolean; dryRun: boolean }) => parseSettlementRunResult(
      await runSettlements({ tenant_id: runOptions.tenantId || null, force: runOptions.force && Boolean(runOptions.tenantId), dry_run: runOptions.dryRun }, platformCommerceRequest),
      runOptions.dryRun,
    ),
    onSuccess: async (runResult, runOptions) => {
      setConfirmRun(false);
      setResult(runResult);
      if (!runOptions.dryRun) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["platform-commerce", "settlements"] }),
          queryClient.invalidateQueries({ queryKey: ["platform-commerce", "payout-attempts"] }),
        ]);
      }
    },
  });
  const selectedEnterprise = enterpriseOptions.find((option) => option.value === tenantId)?.label ?? t("commerceSettlements.selectedEnterprise");
  const scope = tenantId ? selectedEnterprise : t("commerceSettlements.allDueEnterprises");
  const clearRunState = () => {
    setResult(null);
    mutation.reset();
  };
  const confirmationDescription = dryRun
    ? force
      ? t("commerceSettlements.forceDryRunConfirm", { scope })
      : t("commerceSettlements.dryRunConfirm", { scope })
    : force
      ? t("commerceSettlements.forceRunConfirm", { scope })
      : t("commerceSettlements.runConfirm", { scope });
  return (
    <section className={card} aria-labelledby="run-settlement-title">
      <h2 id="run-settlement-title" className="text-lg font-bold text-[#06201c]">{t("commerceSettlements.runTitle")}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold text-[#31594d]">{t("commerceSettlements.enterprise")}<SearchableSelectField value={tenantId} options={enterpriseOptions} placeholder={t("commerceSettlements.searchEnterprises")} disabled={confirmRun || mutation.isPending} onChange={(value) => { setTenantId(value); setForce(false); setDryRun(false); clearRunState(); }} /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("commerceSettlements.runScopeHelp")}</span></label>
        <div className="grid gap-3 pt-1 sm:pt-2">
          <label className="text-sm text-[#31594d]">
            <span className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={force} disabled={!tenantId || confirmRun || mutation.isPending} onChange={(event) => { setForce(event.target.checked); clearRunState(); }} />{t("commerceSettlements.force")}</span>
            <span className="mt-1 block text-xs text-[#52736a]">{tenantId ? t("commerceSettlements.forceHelp") : t("commerceSettlements.forceRequiresEnterprise")}</span>
          </label>
          <label className="text-sm text-[#31594d]">
            <span className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={dryRun} disabled={!tenantId || confirmRun || mutation.isPending} onChange={(event) => { setDryRun(event.target.checked); clearRunState(); }} />{t("commerceSettlements.dryRun")}</span>
            <span className="mt-1 block text-xs text-[#52736a]">{tenantId ? t("commerceSettlements.dryRunHelp") : t("commerceSettlements.dryRunRequiresEnterprise")}</span>
          </label>
        </div>
      </div>
      {tenantsQuery.isPending ? <p className="mt-3 text-sm text-[#52736a]" role="status">{t("commerceSettlements.loadingEnterprises")}</p> : null}
      {tenantsQuery.isError ? <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[#b42318]" role="alert"><span>{t("commerceSettlements.enterprisesUnavailable")}</span><button type="button" onClick={() => void tenantsQuery.refetch()} disabled={tenantsQuery.isFetching} className="rounded-full border border-[#e7b8b2] px-3 py-1.5 text-xs font-semibold disabled:opacity-60">{tenantsQuery.isFetching ? t("commerceSettlements.retrying") : t("commerceSettlements.retry")}</button></div> : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" disabled={mutation.isPending} onClick={() => { clearRunState(); setConfirmRun(true); }} className="w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60 sm:w-auto">{mutation.isPending ? t("commerceSettlements.running") : dryRun ? t("commerceSettlements.previewDryRun") : t("commerceSettlements.runTitle")}</button>
      </div>
      {result ? <p className={`mt-3 text-sm font-medium ${result.kind === "all" && result.failed > 0 ? "text-[#b42318]" : "text-[#167550]"}`} role={result.kind === "all" && result.failed > 0 ? "alert" : "status"}>
        {result.kind === "all"
          ? t("commerceSettlements.runSummary", result)
          : result.preview
            ? t("commerceSettlements.dryRunSummary", { items: result.preview.itemsCount, net: result.preview.netAmount, currency: result.preview.currency, message: result.message })
            : result.message}
      </p> : null}
      {mutation.isError && !confirmRun ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{mutation.error instanceof Error ? mutation.error.message : t("commerceSettlements.runFailed")}</p> : null}
      <ConfirmationDialog
        open={confirmRun}
        title={dryRun ? t("commerceSettlements.confirmDryRunTitle") : t("commerceSettlements.confirmRunTitle")}
        description={confirmationDescription}
        confirmLabel={dryRun ? t("commerceSettlements.previewDryRun") : t("commerceSettlements.confirmRun")}
        cancelLabel={t("commerceSettlements.cancel")}
        pending={mutation.isPending}
        error={mutation.isError ? mutation.error instanceof Error ? mutation.error.message : t("commerceSettlements.runFailed") : null}
        onCancel={() => { setConfirmRun(false); mutation.reset(); }}
        onConfirm={() => mutation.mutate({ tenantId, force, dryRun })}
      />
    </section>
  );
}
