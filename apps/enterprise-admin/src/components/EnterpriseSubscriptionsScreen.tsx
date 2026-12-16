"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, DateCell, MoneyCell, ShortId } from "@ihp/ui";
import { useTenant } from "@ihp/enterprise-runtime";
import EnterpriseCustomerDisplay from "./EnterpriseCustomerDisplay";
import EnterpriseSearchableSelectField, { type EnterpriseSelectOption } from "./EnterpriseSearchableSelectField";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getProducts } from "@ihp/products";
import { getServices } from "@ihp/services";
import {
  CommerceApiError,
  cancelBillingSubscription,
  completeBillingServiceCycle,
  createBillingPlan,
  getBillingSubscription,
  getEnterpriseCurrencies,
  listCurrencies,
  listBillingPlans,
  listBillingSubscriptions,
  listBillingSubscriptionHistory,
  retireBillingPlan,
  type BillingPlan,
  type BillingSubscription,
  type BillingSubscriptionCycle,
  type CreateBillingPlanInput,
  validateBillingPlanDraft,
} from "@ihp/commerce";
import {
  assertEnterpriseCurrencyScope,
  ENTERPRISE_SUPPORTED_CURRENCY_QUERY_KEY,
  enterpriseCurrencySettingsQueryKey,
  getEnterprisePlanCurrencies,
} from "@/lib/enterprise-currencies";
import {
  getEnterpriseProductPlanOptions,
  getEnterpriseServicePlanOptions,
} from "@/lib/enterprise-subscription-item-options";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;
const PAGE_SIZE = 50;
const EMPTY_PLAN: CreateBillingPlanInput = {
  name: "",
  kind: "product",
  item_reference: "",
  amount: "",
  currency: "USD",
  interval: "month",
  interval_count: 1,
};

/** Manages the authenticated Enterprise's billing plans and subscription records. */
export default function EnterpriseSubscriptionsScreen({ enterpriseId }: { enterpriseId: string }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const { tenantId } = useTenant();
  const queryClient = useQueryClient();
  const planQueryKey = ["enterprise-commerce", tenantId ?? "", enterpriseId, "billing", "plans"] as const;
  const subscriptionQueryKey = ["enterprise-commerce", tenantId ?? "", enterpriseId, "billing", "subscriptions"] as const;
  const currencySettingsQueryKey = enterpriseCurrencySettingsQueryKey(tenantId, enterpriseId);
  const [draft, setDraft] = useState<CreateBillingPlanInput>(EMPTY_PLAN);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [planOffset, setPlanOffset] = useState(0);
  const [subscriptionOffset, setSubscriptionOffset] = useState(0);
  const [planToRetire, setPlanToRetire] = useState<BillingPlan | null>(null);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState<string | null>(null);
  const subscriptionDetailsRef = useRef<HTMLDivElement | null>(null);
  const [historyOffset, setHistoryOffset] = useState(0);
  const [cancelRequest, setCancelRequest] = useState<{ id: string; at_period_end: boolean } | null>(null);
  useEffect(() => {
    if (selectedSubscriptionId) subscriptionDetailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedSubscriptionId]);
  const currenciesQuery = useQuery({
    queryKey: ENTERPRISE_SUPPORTED_CURRENCY_QUERY_KEY,
    queryFn: () => listCurrencies(REQUEST_OPTIONS),
    enabled: Boolean(tenantId && enterpriseId),
    retry: false,
    staleTime: 30_000,
  });
  const enterpriseCurrenciesQuery = useQuery({
    queryKey: currencySettingsQueryKey,
    queryFn: async () => {
      if (!tenantId) throw new Error(t("tenantUnavailable"));
      return assertEnterpriseCurrencyScope(
        await getEnterpriseCurrencies(enterpriseId, REQUEST_OPTIONS),
        enterpriseId,
        tenantId,
      );
    },
    enabled: Boolean(tenantId && enterpriseId),
    retry: false,
    staleTime: 30_000,
  });
  const currencyOptions = useMemo<EnterpriseSelectOption[]>(() => {
    if (!currenciesQuery.data || !enterpriseCurrenciesQuery.data) return [];
    return getEnterprisePlanCurrencies(currenciesQuery.data.items, enterpriseCurrenciesQuery.data)
      .map((currency) => ({
        value: currency.code,
        label: `${currency.code} - ${currency.name}`,
      }));
  }, [currenciesQuery.data, enterpriseCurrenciesQuery.data]);
  const planItemsQuery = useQuery({
    queryKey: [...subscriptionQueryKey, "plan-items", draft.kind],
    queryFn: async () => {
      if (!tenantId || !enterpriseId) throw new Error(t("tenantUnavailable"));
      if (draft.kind === "product") {
        return getEnterpriseProductPlanOptions(await getProducts(), enterpriseId);
      }
      return getEnterpriseServicePlanOptions(await getServices(), enterpriseId);
    },
    enabled: Boolean(tenantId && enterpriseId),
    retry: false,
    staleTime: 30_000,
  });
  const itemOptions = planItemsQuery.data ?? [];
  const plansQuery = useQuery({
    queryKey: [...planQueryKey, planOffset, PAGE_SIZE],
    queryFn: () => {
      if (!tenantId) throw new Error(t("tenantUnavailable"));
      return listBillingPlans({ tenant_id: tenantId, offset: planOffset, limit: PAGE_SIZE }, REQUEST_OPTIONS);
    },
    enabled: Boolean(tenantId && enterpriseId),
    retry: false,
    staleTime: 30_000,
  });
  const subscriptionsQuery = useQuery({
    queryKey: [...subscriptionQueryKey, subscriptionOffset, PAGE_SIZE],
    queryFn: () => listBillingSubscriptions({ offset: subscriptionOffset, limit: PAGE_SIZE }, REQUEST_OPTIONS),
    enabled: Boolean(tenantId && enterpriseId),
    retry: false,
    staleTime: 30_000,
  });
  const subscriptionDetailQuery = useQuery({
    queryKey: [...subscriptionQueryKey, "detail", selectedSubscriptionId],
    queryFn: () => {
      if (!selectedSubscriptionId) throw new Error("Select a subscription to load its details.");
      return getBillingSubscription(selectedSubscriptionId, REQUEST_OPTIONS);
    },
    enabled: Boolean(tenantId && enterpriseId && selectedSubscriptionId),
    retry: false,
  });
  const subscriptionHistoryQuery = useQuery({
    queryKey: [...subscriptionQueryKey, "history", selectedSubscriptionId, historyOffset, PAGE_SIZE],
    queryFn: () => {
      if (!selectedSubscriptionId) throw new Error("Select a subscription to load its billing history.");
      return listBillingSubscriptionHistory(selectedSubscriptionId, { offset: historyOffset, limit: PAGE_SIZE }, REQUEST_OPTIONS);
    },
    enabled: Boolean(tenantId && enterpriseId && selectedSubscriptionId),
    retry: false,
  });
  const createMutation = useMutation({
    mutationFn: () => {
      if (!tenantId || !enterpriseId) throw new Error(t("tenantUnavailable"));
      const validation = validateBillingPlanDraft(draft, currencyOptions.map((currency) => currency.value), t("planCurrencyInvalid"), false);
      if (validation) throw new Error(validation);
      const serverDerivedPayload: CreateBillingPlanInput = {
        name: draft.name,
        kind: draft.kind,
        item_reference: draft.item_reference,
        amount: draft.amount,
        currency: draft.currency,
        interval: draft.interval,
        interval_count: draft.interval_count,
      };
      return createBillingPlan(serverDerivedPayload, REQUEST_OPTIONS);
    },
    onSuccess: async () => {
      setNotice("Subscription plan created.");
      setDraft(EMPTY_PLAN);
      setConfirmCreate(false);
      setPlanOffset(0);
      await queryClient.invalidateQueries({ queryKey: planQueryKey });
    },
    onError: (mutationError) => setError(errorMessage(mutationError, "Plan could not be created.")),
  });
  const retireMutation = useMutation({
    mutationFn: (planId: string) => retireBillingPlan(planId, REQUEST_OPTIONS),
    onSuccess: async () => {
      setNotice("Subscription plan retired.");
      setPlanToRetire(null);
      await queryClient.invalidateQueries({ queryKey: planQueryKey });
    },
  });
  const cancelSubscriptionMutation = useMutation({
    mutationFn: (input: { id: string; at_period_end: boolean }) => cancelBillingSubscription(input.id, { at_period_end: input.at_period_end }, REQUEST_OPTIONS),
    onSuccess: async (_subscription, input) => {
      setNotice(input.at_period_end ? "Subscription cancellation scheduled for period end." : "Subscription cancelled immediately.");
      setCancelRequest(null);
      await queryClient.invalidateQueries({ queryKey: subscriptionQueryKey });
    },
  });
  const completeCycleMutation = useMutation({
    mutationFn: (cycleId: string) => completeBillingServiceCycle(cycleId, REQUEST_OPTIONS),
    onSuccess: async () => {
      setNotice("Paid service cycle marked complete.");
      await queryClient.invalidateQueries({ queryKey: subscriptionQueryKey });
    },
  });
  const requestCreate = () => {
    const validation = validateBillingPlanDraft(draft, currencyOptions.map((currency) => currency.value), t("planCurrencyInvalid"), false);
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    setConfirmCreate(true);
  };

  return (
    <main className="min-w-0 space-y-5 bg-white p-4 sm:p-6 lg:p-8">
      <header><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#52736a]">Finance</p><h1 className="mt-1 text-2xl font-extrabold text-[#06201c]">Subscriptions</h1><p className="mt-2 text-sm text-[#52736a]">Create plans and review subscriptions for the authenticated enterprise.</p><p className="mt-2 max-w-3xl text-xs text-[#52736a]">Due recurring charges are processed by the billing scheduler. Product cycles create refill orders; paid service cycles need to be marked complete here.</p></header>
      {notice ? <p role="status" className="text-sm font-medium text-[#167550]">{notice}</p> : null}
      {!tenantId ? <p role="alert" className="text-sm text-[#b42318]">{t("tenantUnavailable")}</p> : null}
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="enterprise-create-plan">
        <h2 id="enterprise-create-plan" className="text-lg font-bold text-[#06201c]">Create subscription plan</h2>
        {(currenciesQuery.isPending || enterpriseCurrenciesQuery.isPending) && tenantId ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("planCurrenciesLoading")}</p> : null}
        {(currenciesQuery.isError || enterpriseCurrenciesQuery.isError) ? <div role="alert" className="mt-3 text-sm text-[#b42318]"><span>{errorMessage(currenciesQuery.error ?? enterpriseCurrenciesQuery.error, t("planCurrenciesLoadFailed"))}</span><button type="button" className="ml-2 underline focus-visible:outline focus-visible:outline-2" onClick={() => { void currenciesQuery.refetch(); void enterpriseCurrenciesQuery.refetch(); }}>{t("planCurrenciesRetry")}</button></div> : null}
        {!currenciesQuery.isPending && !enterpriseCurrenciesQuery.isPending && !currenciesQuery.isError && !enterpriseCurrenciesQuery.isError && currencyOptions.length === 0 ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{t("planCurrenciesUnavailable")}</p> : null}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <EnterprisePlanField label={t("planName")}><input maxLength={200} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder={t("planNamePlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("planNameHelper")}</span></EnterprisePlanField>
          <EnterprisePlanField label={t("planItemKind")}><select value={draft.kind} onChange={(event) => setDraft((current) => ({ ...current, kind: event.target.value as CreateBillingPlanInput["kind"], item_reference: "" }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm"><option value="product">Product</option><option value="service">Service</option></select><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("planItemKindHelper")}</span></EnterprisePlanField>
          <EnterprisePlanField label={t(draft.kind === "product" ? "planProductLabel" : "planServiceLabel")}>
            <EnterpriseSearchableSelectField
              value={draft.item_reference}
              options={itemOptions}
              placeholder={t(draft.kind === "product" ? "planProductSelectPlaceholder" : "planServiceSelectPlaceholder")}
              descriptionId="plan-item-reference-help"
              onChange={(value) => setDraft((current) => ({ ...current, item_reference: value }))}
            />
            <span id="plan-item-reference-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("planItemReferenceHelper")}</span>
            {planItemsQuery.isPending ? <span role="status" className="mt-1 block text-xs font-normal text-[#52736a]">{t(draft.kind === "product" ? "planProductsLoading" : "planServicesLoading")}</span> : null}
            {planItemsQuery.isError ? <span role="alert" className="mt-1 block text-xs font-normal text-[#b42318]">{errorMessage(planItemsQuery.error, t("planItemsLoadFailed"))} <button type="button" className="underline" onClick={() => void planItemsQuery.refetch()}>{t("planItemsRetry")}</button></span> : null}
            {tenantId && enterpriseId && !planItemsQuery.isPending && !planItemsQuery.isError && itemOptions.length === 0 ? <span role="status" className="mt-1 block text-xs font-normal text-[#52736a]">{t(draft.kind === "product" ? "planNoProducts" : "planNoServices")}</span> : null}
          </EnterprisePlanField>
          <EnterprisePlanField label="Amount"><input type="number" min="0" step="0.0001" value={draft.amount} onChange={(event) => setDraft((current) => ({ ...current, amount: event.target.value }))} placeholder={t("planAmountPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("planAmountHelper")}</span></EnterprisePlanField>
          <EnterprisePlanField label="Currency"><EnterpriseSearchableSelectField value={draft.currency} options={currencyOptions} placeholder={t("planCurrencyPlaceholder")} onChange={(value) => setDraft((current) => ({ ...current, currency: value }))} /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("planCurrencyHelper")}</span></EnterprisePlanField>
          <EnterprisePlanField label="Interval"><select value={draft.interval} onChange={(event) => setDraft((current) => ({ ...current, interval: event.target.value as CreateBillingPlanInput["interval"] }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm"><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option><option value="year">Year</option></select><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("planIntervalHelper")}</span></EnterprisePlanField>
          <EnterprisePlanField label="Interval count"><input type="number" min={1} max={36} value={draft.interval_count} onChange={(event) => setDraft((current) => ({ ...current, interval_count: Number(event.target.value) }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm" /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("planIntervalCountHelper")}</span></EnterprisePlanField>
        </div>
        {error ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
        <button type="button" disabled={createMutation.isPending || currencyOptions.length === 0 || planItemsQuery.isPending || planItemsQuery.isError || itemOptions.length === 0} onClick={() => { setError(null); setNotice(null); requestCreate(); }} className="mt-4 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{createMutation.isPending ? "Creating..." : "Review plan"}</button>
      </section>
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm" aria-labelledby="enterprise-plans">
        <h2 id="enterprise-plans" className="text-lg font-bold text-[#06201c]">Plans</h2>
        {tenantId && enterpriseId && plansQuery.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">Loading plans...</p> : null}
        {plansQuery.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(plansQuery.error, "Plans could not be loaded.")}</p> : null}
        {plansQuery.data ? <EnterprisePlanTable plans={plansQuery.data.items} onRetire={(plan) => setPlanToRetire(plan)} retiring={retireMutation.isPending} /> : null}
        {retireMutation.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(retireMutation.error, "Plan could not be retired.")}</p> : null}
        {plansQuery.data ? <div className="mt-4 flex justify-between border-t border-[#edf3f0] pt-3 text-sm"><span>{planOffset === 0 ? "First page" : `Offset ${planOffset}`}</span><div className="flex gap-2"><button type="button" disabled={planOffset === 0 || plansQuery.isFetching} onClick={() => setPlanOffset((value) => Math.max(0, value - PAGE_SIZE))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Previous</button><button type="button" disabled={plansQuery.isFetching || plansQuery.data.items.length < PAGE_SIZE} onClick={() => setPlanOffset((value) => value + PAGE_SIZE)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Next</button></div></div> : null}
      </section>
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm" aria-labelledby="enterprise-subscriptions">
        <h2 id="enterprise-subscriptions" className="text-lg font-bold text-[#06201c]">Subscriptions</h2>
        {subscriptionsQuery.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">Loading subscriptions...</p> : null}
        {subscriptionsQuery.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(subscriptionsQuery.error, "Subscriptions could not be loaded.")}</p> : null}
        {subscriptionsQuery.data ? (
          <EnterpriseSubscriptionTable
            subscriptions={subscriptionsQuery.data.items}
            onView={(subscriptionId) => {
              setSelectedSubscriptionId(subscriptionId);
              setHistoryOffset(0);
              cancelSubscriptionMutation.reset();
              completeCycleMutation.reset();
            }}
          />
        ) : null}
        {subscriptionsQuery.data ? <div className="mt-4 flex justify-between border-t border-[#edf3f0] pt-3 text-sm"><span>{subscriptionOffset === 0 ? "First page" : `Offset ${subscriptionOffset}`}</span><div className="flex gap-2"><button type="button" disabled={subscriptionOffset === 0 || subscriptionsQuery.isFetching} onClick={() => setSubscriptionOffset((value) => Math.max(0, value - PAGE_SIZE))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Previous</button><button type="button" disabled={subscriptionsQuery.isFetching || subscriptionsQuery.data.items.length < PAGE_SIZE} onClick={() => setSubscriptionOffset((value) => value + PAGE_SIZE)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Next</button></div></div> : null}
        {selectedSubscriptionId ? (
          <div ref={subscriptionDetailsRef} className="scroll-mt-24">
            <EnterpriseSubscriptionDetails
              subscription={subscriptionDetailQuery.data}
              detailPending={subscriptionDetailQuery.isPending}
              detailError={subscriptionDetailQuery.error}
              history={subscriptionHistoryQuery.data?.items}
              historyPending={subscriptionHistoryQuery.isPending}
              historyError={subscriptionHistoryQuery.error}
              historyOffset={historyOffset}
              pageSize={PAGE_SIZE}
              historyFetching={subscriptionHistoryQuery.isFetching}
              onHistoryOffsetChange={setHistoryOffset}
              onClose={() => setSelectedSubscriptionId(null)}
              onCancel={(atPeriodEnd) => subscriptionDetailQuery.data && setCancelRequest({ id: subscriptionDetailQuery.data.id, at_period_end: atPeriodEnd })}
              onCompleteCycle={(cycleId) => completeCycleMutation.mutate(cycleId)}
              completingCycle={completeCycleMutation.isPending}
              cancelError={cancelSubscriptionMutation.error}
              completeError={completeCycleMutation.error}
            />
          </div>
        ) : null}
      </section>
      <ConfirmationDialog
        open={cancelRequest !== null}
        title={cancelRequest?.at_period_end ? "Schedule subscription cancellation?" : "Cancel subscription now?"}
        description={cancelRequest?.at_period_end
          ? "The subscription remains active through its current billing period and will not renew afterward."
          : "This ends the subscription immediately. Existing cycle payments are not automatically refunded."}
        confirmLabel={cancelRequest?.at_period_end ? "Schedule cancellation" : "Cancel now"}
        cancelLabel="Keep subscription"
        destructive
        pending={cancelSubscriptionMutation.isPending}
        error={cancelSubscriptionMutation.isError ? errorMessage(cancelSubscriptionMutation.error, "Subscription could not be cancelled.") : null}
        onCancel={() => { setCancelRequest(null); cancelSubscriptionMutation.reset(); }}
        onConfirm={() => { if (cancelRequest && !cancelSubscriptionMutation.isPending) cancelSubscriptionMutation.mutate(cancelRequest); }}
      />
      <ConfirmationDialog
        open={confirmCreate}
        title={t("planConfirmTitle")}
        description={t("planConfirmDescription", {
          name: draft.name.trim(),
          amount: `${draft.amount} ${draft.currency}`,
          interval: `${draft.interval_count} ${draft.interval}`,
        })}
        confirmLabel={t("planConfirmCreate")}
        cancelLabel={t("cancelEdit")}
        pending={createMutation.isPending}
        error={createMutation.isError ? errorMessage(createMutation.error, t("planCreateFailed")) : null}
        onCancel={() => { setConfirmCreate(false); createMutation.reset(); }}
        onConfirm={() => { if (!createMutation.isPending) createMutation.mutate(); }}
      />
      <ConfirmationDialog
        open={planToRetire !== null}
        title="Retire subscription plan?"
        description={planToRetire ? `Retiring "${planToRetire.name}" stops future subscriptions using this plan. Existing active subscriptions are not automatically cancelled.` : ""}
        confirmLabel="Retire plan"
        destructive
        pending={retireMutation.isPending}
        error={retireMutation.isError ? errorMessage(retireMutation.error, "Plan could not be retired.") : null}
        onCancel={() => setPlanToRetire(null)}
        onConfirm={() => {
          if (planToRetire) retireMutation.mutate(planToRetire.id);
        }}
      />
    </main>
  );
}

type EnterprisePlanFieldProps = { label: string; children: ReactNode };

/** Renders a labelled Enterprise plan form field. */
function EnterprisePlanField({ label, children }: EnterprisePlanFieldProps) {
  return <label className="text-sm font-semibold text-[#31594d]">{label}{children}</label>;
}

/** Converts unknown Commerce failures into safe display text. */
function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof CommerceApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

function EnterprisePlanTable({ plans, onRetire, retiring }: { plans: readonly BillingPlan[]; onRetire: (plan: BillingPlan) => void; retiring: boolean }) {
  return <div className="mt-4 overflow-x-auto"><table className="min-w-[800px] w-full text-left text-sm"><thead className="border-b border-[#e1ebe6] text-xs font-bold uppercase text-[#52736a]"><tr>{["Name", "Kind", "Amount", "Interval", "Status", "Actions"].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead><tbody>{plans.length === 0 ? <tr><td colSpan={6} className="px-3 py-8 text-center text-sm text-[#52736a]">No plans found.</td></tr> : plans.map((plan) => <tr key={plan.id} className="border-b border-[#edf3f0]"><td className="px-3 py-3 font-semibold">{plan.name}</td><td className="px-3 py-3">{plan.kind === "product" ? "Product" : "Service"}</td><td className="px-3 py-3"><MoneyCell value={plan.amount} currency={plan.currency} /></td><td className="px-3 py-3">{plan.interval_count} {plan.interval}</td><td className="px-3 py-3">{plan.status ? plan.status.replace(/_/g, " ") : plan.active === false ? "Inactive" : "Active"}</td><td className="px-3 py-3"><button type="button" disabled={retiring} onClick={() => onRetire(plan)} className="rounded-full border border-[#e7c8c4] px-3 py-1.5 text-xs font-semibold text-[#a03a2f] disabled:opacity-60">Retire</button></td></tr>)}</tbody></table></div>;
}

function EnterpriseSubscriptionTable({ subscriptions, onView }: { subscriptions: readonly BillingSubscription[]; onView: (subscriptionId: string) => void }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="min-w-[980px] w-full text-left text-sm">
        <thead className="border-b border-[#e1ebe6] text-xs font-bold uppercase text-[#52736a]"><tr>{["ID", "Plan", "Customer", "Status", "Amount", "Billing schedule", "Action"].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead>
        <tbody>{subscriptions.length === 0 ? <tr><td colSpan={7} className="px-3 py-8 text-center text-sm text-[#52736a]">No subscriptions found.</td></tr> : subscriptions.map((subscription) => {
          const snapshot = subscription.plan_snapshot;
          const amount = snapshot?.amount ?? subscription.amount;
          const currency = snapshot?.currency ?? subscription.currency;
          const interval = snapshot?.interval ?? subscription.interval;
          const intervalCount = snapshot?.interval_count ?? subscription.interval_count ?? 1;
          return (
            <tr key={subscription.id} className="border-b border-[#edf3f0]">
              <td className="px-3 py-3"><ShortId value={subscription.id} /></td>
              <td className="px-3 py-3"><div className="font-semibold">{snapshot?.name || "Plan"}</div><div className="mt-1"><ShortId value={subscription.plan_id} /></div></td>
              <td className="px-3 py-3"><EnterpriseCustomerDisplay record={subscription} fallback="Customer" /></td>
              <td className="px-3 py-3 capitalize">{subscription.status.replace(/_/g, " ")}</td>
              <td className="px-3 py-3">{amount && currency ? <MoneyCell value={amount} currency={currency} /> : "—"}</td>
              <td className="px-3 py-3 text-xs text-[#52736a]"><div>{intervalCount} {interval || "billing interval"}{Number(intervalCount) === 1 ? "" : "s"}</div><div className="mt-1">{subscription.next_billing_at ? <>Next: <DateCell value={subscription.next_billing_at} /></> : "No next billing date"}</div></td>
              <td className="px-3 py-3"><button type="button" onClick={() => onView(subscription.id)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d]">Details & history</button></td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

function EnterpriseSubscriptionDetails({
  subscription,
  detailPending,
  detailError,
  history,
  historyPending,
  historyError,
  historyOffset,
  pageSize,
  historyFetching,
  onHistoryOffsetChange,
  onClose,
  onCancel,
  onCompleteCycle,
  completingCycle,
  cancelError,
  completeError,
}: {
  subscription?: BillingSubscription;
  detailPending: boolean;
  detailError: unknown;
  history?: readonly BillingSubscriptionCycle[];
  historyPending: boolean;
  historyError: unknown;
  historyOffset: number;
  pageSize: number;
  historyFetching: boolean;
  onHistoryOffsetChange: (offset: number) => void;
  onClose: () => void;
  onCancel: (atPeriodEnd: boolean) => void;
  onCompleteCycle: (cycleId: string) => void;
  completingCycle: boolean;
  cancelError: unknown;
  completeError: unknown;
}) {
  if (detailPending) return <p role="status" className="mt-4 text-sm text-[#52736a]">Loading subscription details...</p>;
  if (detailError) return <p role="alert" className="mt-4 text-sm text-[#b42318]">{errorMessage(detailError, "Subscription details could not be loaded.")}</p>;
  if (!subscription) return null;

  const snapshot = subscription.plan_snapshot;
  const interval = snapshot?.interval ?? subscription.interval;
  const intervalCount = snapshot?.interval_count ?? subscription.interval_count ?? 1;
  const canCancel = ["active", "pending", "past_due", "unpaid"].includes(subscription.status)
    && !subscription.cancel_at_period_end;
  const canScheduleCancellation = subscription.status === "active";

  return (
    <div className="mt-5 rounded-xl border border-[#e1ebe6] bg-[#fbfdfc] p-4" aria-labelledby="enterprise-subscription-detail-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="enterprise-subscription-detail-title" className="text-base font-bold text-[#06201c]">{snapshot?.name || "Subscription details"}</h3>
          <p className="mt-1 text-xs capitalize text-[#52736a]">Status: {subscription.status.replace(/_/g, " ")}</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d]">Close</button>
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Subscription ID</dt><dd className="mt-1"><ShortId value={subscription.id} /></dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Plan ID</dt><dd className="mt-1"><ShortId value={subscription.plan_id} /></dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Customer</dt><dd className="mt-1"><EnterpriseCustomerDisplay record={subscription} fallback="Not supplied" /></dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Item</dt><dd className="mt-1 text-xs">{snapshot?.kind || "—"} · <span className="break-all font-mono">{snapshot?.item_reference || "—"}</span></dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Recurring amount</dt><dd className="mt-1">{snapshot?.amount && snapshot.currency ? <MoneyCell value={snapshot.amount} currency={snapshot.currency} /> : "—"}</dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Schedule</dt><dd className="mt-1">{intervalCount} {interval || "—"}{Number(intervalCount) === 1 ? "" : "s"}</dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Next billing</dt><dd className="mt-1">{subscription.next_billing_at ? <DateCell value={subscription.next_billing_at} /> : "—"}</dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Payment provider</dt><dd className="mt-1">{subscription.provider || "—"}</dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Recurring consent</dt><dd className="mt-1">{subscription.consent_at ? <DateCell value={subscription.consent_at} /> : "—"}</dd></div>
      </dl>
      {subscription.cancel_at_period_end ? <p role="status" className="mt-4 text-sm text-[#8a5a00]">Cancellation is scheduled for the end of the current billing period.</p> : null}
      {subscription.cancelled_at ? <p className="mt-2 text-sm text-[#52736a]">Cancelled at: <DateCell value={subscription.cancelled_at} /></p> : null}
      {canCancel ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {canScheduleCancellation ? <button type="button" onClick={() => onCancel(true)} className="rounded-full border border-[#e7c8c4] px-3 py-1.5 text-xs font-semibold text-[#a03a2f]">Cancel at period end</button> : null}
          <button type="button" onClick={() => onCancel(false)} className="rounded-full border border-[#e7c8c4] px-3 py-1.5 text-xs font-semibold text-[#a03a2f]">Cancel now</button>
        </div>
      ) : null}
      {cancelError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(cancelError, "Subscription could not be cancelled.")}</p> : null}
      {completeError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(completeError, "Service cycle could not be completed.")}</p> : null}
      <div className="mt-5 border-t border-[#e1ebe6] pt-4">
        <h4 className="text-sm font-bold text-[#06201c]">Billing cycle history</h4>
        {historyPending ? <p role="status" className="mt-2 text-sm text-[#52736a]">Loading cycle history...</p> : null}
        {historyError ? <p role="alert" className="mt-2 text-sm text-[#b42318]">{errorMessage(historyError, "Billing history could not be loaded.")}</p> : null}
        {history ? <EnterpriseSubscriptionHistoryTable cycles={history} isService={snapshot?.kind === "service"} onComplete={onCompleteCycle} completing={completingCycle} /> : null}
        {history ? (
          <div className="mt-3 flex justify-between text-xs text-[#52736a]">
            <span>{historyOffset === 0 ? "First page" : `Offset ${historyOffset}`}</span>
            <div className="flex gap-2">
              <button type="button" disabled={historyOffset === 0 || historyFetching} onClick={() => onHistoryOffsetChange(Math.max(0, historyOffset - pageSize))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Previous</button>
              <button type="button" disabled={historyFetching || history.length < pageSize} onClick={() => onHistoryOffsetChange(historyOffset + pageSize)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Next</button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function EnterpriseSubscriptionHistoryTable({
  cycles,
  isService,
  onComplete,
  completing,
}: {
  cycles: readonly BillingSubscriptionCycle[];
  isService: boolean;
  onComplete: (cycleId: string) => void;
  completing: boolean;
}) {
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="min-w-[900px] w-full text-left text-xs">
        <thead className="border-b border-[#e1ebe6] font-bold uppercase text-[#52736a]"><tr>{["Period", "Status", "Attempts", "Retry", "Payment", "Fulfillment", "Action"].map((label) => <th key={label} className="px-3 py-2">{label}</th>)}</tr></thead>
        <tbody>{cycles.length === 0 ? <tr><td colSpan={7} className="px-3 py-6 text-center text-[#52736a]">No billing cycles recorded.</td></tr> : cycles.map((cycle) => (
          <tr key={cycle.id} className="border-b border-[#edf3f0]">
            <td className="px-3 py-2"><DateCell value={cycle.period_start} /> – <DateCell value={cycle.period_end} /></td>
            <td className="px-3 py-2 capitalize">{cycle.status.replace(/_/g, " ")}</td>
            <td className="px-3 py-2">{cycle.attempts}</td>
            <td className="px-3 py-2">{cycle.retry_at ? <DateCell value={cycle.retry_at} /> : "—"}</td>
            <td className="px-3 py-2">{cycle.payment_id ? <ShortId value={cycle.payment_id} /> : "—"}</td>
            <td className="px-3 py-2">{cycle.fulfillment_order_id ? <ShortId value={cycle.fulfillment_order_id} /> : cycle.completed_at ? <>Completed <DateCell value={cycle.completed_at} /></> : "—"}</td>
            <td className="px-3 py-2">{isService && cycle.status === "paid" && !cycle.completed_at ? <button type="button" disabled={completing} onClick={() => onComplete(cycle.id)} className="rounded-full border border-[#d7e5df] px-3 py-1 font-semibold text-[#31594d] disabled:opacity-50">Mark complete</button> : "—"}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
