"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, DateCell, MoneyCell, ShortId } from "@ihp/ui";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";
import {
  CommerceApiError,
  cancelBillingSubscription,
  completeBillingServiceCycle,
  createBillingPlan,
  getBillingSubscription,
  listCurrencies,
  listBillingPlans,
  listBillingSubscriptions,
  listBillingSubscriptionHistory,
  retireBillingPlan,
  type CreateBillingPlanInput,
  type BillingPlan,
  type BillingSubscription,
  type BillingSubscriptionCycle,
  validateBillingPlanDraft,
} from "@ihp/commerce";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { getPlatformSubscriptionItemOptions } from "@/lib/platform-subscription-items-client";

const CARD = "rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6";
const PAGE_SIZE = 50;
const PLAN_KEY = ["platform-commerce", "billing", "plans"] as const;
const SUBSCRIPTION_KEY = ["platform-commerce", "billing", "subscriptions"] as const;
const EMPTY_PLAN: CreateBillingPlanInput = {
  tenant_id: "",
  name: "",
  kind: "product",
  item_reference: "",
  amount: "",
  currency: "USD",
  interval: "month",
  interval_count: 1,
};

/** Displays subscription plans and subscriptions for Super Admin management. */
export default function PlatformSubscriptionsScreen() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const tenantsQuery = usePlatformEnterpriseTenants();
  const [draft, setDraft] = useState<CreateBillingPlanInput>(EMPTY_PLAN);
  const [planTenantId, setPlanTenantId] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [planOffset, setPlanOffset] = useState(0);
  const [subscriptionOffset, setSubscriptionOffset] = useState(0);
  const [planToRetire, setPlanToRetire] = useState<BillingPlan | null>(null);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState<string | null>(null);
  const [historyOffset, setHistoryOffset] = useState(0);
  const [cancelRequest, setCancelRequest] = useState<{ id: string; at_period_end: boolean } | null>(null);
  const tenantOptions = useMemo(
    () => (tenantsQuery.data?.items ?? []).map((tenant) => ({ value: tenant.id, label: tenant.name })),
    [tenantsQuery.data?.items],
  );
  const currenciesQuery = useQuery({
    queryKey: ["platform-commerce", "currencies", "supported"],
    queryFn: () => listCurrencies(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const currencyOptions = useMemo<SearchableSelectOption[]>(
    () => (currenciesQuery.data?.items ?? [])
      .filter((currency) => currency.is_active)
      .map((currency) => ({ value: currency.code, label: `${currency.code} - ${currency.name}` })),
    [currenciesQuery.data?.items],
  );
  const planItemsQuery = useQuery({
    queryKey: [...PLAN_KEY, "items", draft.tenant_id ?? "", draft.kind],
    queryFn: async () => {
      const tenantId = draft.tenant_id;
      if (!tenantId) throw new Error(t("billingPlans.selectEnterpriseFirst"));
      return getPlatformSubscriptionItemOptions(tenantId, draft.kind);
    },
    enabled: Boolean(draft.tenant_id),
    retry: false,
    staleTime: 30_000,
  });
  const itemOptions = planItemsQuery.data ?? [];
  const plansQuery = useQuery({
    queryKey: [...PLAN_KEY, planTenantId, planOffset, PAGE_SIZE],
    queryFn: () => {
      if (!planTenantId) throw new Error(t("billingPlans.plansTenantPrompt"));
      return listBillingPlans({ tenant_id: planTenantId, offset: planOffset, limit: PAGE_SIZE }, platformCommerceRequest);
    },
    enabled: Boolean(planTenantId),
    retry: false,
    staleTime: 30_000,
  });
  const subscriptionsQuery = useQuery({
    queryKey: [...SUBSCRIPTION_KEY, subscriptionOffset, PAGE_SIZE],
    queryFn: () => listBillingSubscriptions({ offset: subscriptionOffset, limit: PAGE_SIZE }, platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const subscriptionDetailQuery = useQuery({
    queryKey: [...SUBSCRIPTION_KEY, "detail", selectedSubscriptionId],
    queryFn: () => {
      if (!selectedSubscriptionId) throw new Error("Select a subscription to load its details.");
      return getBillingSubscription(selectedSubscriptionId, platformCommerceRequest);
    },
    enabled: Boolean(selectedSubscriptionId),
    retry: false,
  });
  const subscriptionHistoryQuery = useQuery({
    queryKey: [...SUBSCRIPTION_KEY, "history", selectedSubscriptionId, historyOffset, PAGE_SIZE],
    queryFn: () => {
      if (!selectedSubscriptionId) throw new Error("Select a subscription to load its billing history.");
      return listBillingSubscriptionHistory(selectedSubscriptionId, { offset: historyOffset, limit: PAGE_SIZE }, platformCommerceRequest);
    },
    enabled: Boolean(selectedSubscriptionId),
    retry: false,
  });
  const createMutation = useMutation({
    mutationFn: () => {
      const validation = validateBillingPlanDraft(draft, currencyOptions.map((currency) => currency.value), t("billingPlans.currencyInvalid"), true);
      if (validation) throw new Error(validation);
      return createBillingPlan(draft, platformCommerceRequest);
    },
    onSuccess: async (createdPlan) => {
      setNotice("Subscription plan created.");
      setDraft(EMPTY_PLAN);
      setConfirmCreate(false);
      setPlanTenantId(createdPlan.tenant_id ?? draft.tenant_id ?? "");
      setPlanOffset(0);
      await queryClient.invalidateQueries({ queryKey: PLAN_KEY });
    },
    onError: (error) => setFormError(errorMessage(error, "Plan could not be created.")),
  });
  const retireMutation = useMutation({
    mutationFn: (planId: string) => retireBillingPlan(planId, platformCommerceRequest),
    onSuccess: async () => {
      setNotice("Subscription plan retired.");
      setPlanToRetire(null);
      await queryClient.invalidateQueries({ queryKey: PLAN_KEY });
    },
  });
  const cancelSubscriptionMutation = useMutation({
    mutationFn: (input: { id: string; at_period_end: boolean }) => cancelBillingSubscription(input.id, { at_period_end: input.at_period_end }, platformCommerceRequest),
    onSuccess: async (_subscription, input) => {
      setNotice(input.at_period_end ? "Subscription cancellation scheduled for period end." : "Subscription cancelled immediately.");
      setCancelRequest(null);
      await queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
    },
  });
  const completeCycleMutation = useMutation({
    mutationFn: (cycleId: string) => completeBillingServiceCycle(cycleId, platformCommerceRequest),
    onSuccess: async () => {
      setNotice("Paid service cycle marked complete.");
      await queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
    },
  });
  const requestCreate = () => {
    const validation = validateBillingPlanDraft(draft, currencyOptions.map((currency) => currency.value), t("billingPlans.currencyInvalid"), true);
    if (validation) {
      setFormError(validation);
      return;
    }
    setFormError(null);
    setConfirmCreate(true);
  };
  const selectedTenant = tenantOptions.find((option) => option.value === draft.tenant_id)?.label ?? t("billingPlans.enterpriseUnavailable");

  return (
    <div className="space-y-5">
      {notice ? <p role="status" className="text-sm font-medium text-[#167550]">{notice}</p> : null}
      <section className={CARD} aria-labelledby="create-plan-title">
        <h2 id="create-plan-title" className="text-lg font-bold text-[#06201c]">Create subscription plan</h2>
        {currenciesQuery.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("billingPlans.currencyLoading")}</p> : null}
        {currenciesQuery.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(currenciesQuery.error, t("billingPlans.currencyLoadFailed"))} <button type="button" className="underline focus-visible:outline focus-visible:outline-2" onClick={() => { void currenciesQuery.refetch(); }}>{t("billingPlans.currencyRetry")}</button></p> : null}
        {!currenciesQuery.isPending && !currenciesQuery.isError && currencyOptions.length === 0 ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{t("billingPlans.currencyUnavailable")}</p> : null}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <PlanField label="Tenant">
            <SearchableSelectField value={draft.tenant_id ?? ""} options={tenantOptions} placeholder="Search enterprise by name or ID" onChange={(value) => setDraft((current) => ({ ...current, tenant_id: value, item_reference: "" }))} />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">Choose the enterprise that owns this recurring plan.</span>
          </PlanField>
          <PlanField label={t("billingPlans.planName")}><input maxLength={200} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder={t("billingPlans.planNamePlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("billingPlans.planNameHelper")}</span></PlanField>
          <PlanField label={t("billingPlans.itemKind")}><select value={draft.kind} onChange={(event) => setDraft((current) => ({ ...current, kind: event.target.value as CreateBillingPlanInput["kind"], item_reference: "" }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm"><option value="product">Product</option><option value="service">Service</option></select><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("billingPlans.itemKindHelper")}</span></PlanField>
          <PlanField label={t(draft.kind === "product" ? "billingPlans.productLabel" : "billingPlans.serviceLabel")}>
            <SearchableSelectField
              value={draft.item_reference}
              options={itemOptions}
              placeholder={t(draft.kind === "product" ? "billingPlans.productSelectPlaceholder" : "billingPlans.serviceSelectPlaceholder")}
              disabled={!draft.tenant_id || planItemsQuery.isPending || planItemsQuery.isError}
              onChange={(value) => setDraft((current) => ({ ...current, item_reference: value }))}
              descriptionId="billing-plan-item-help"
            />
            <span id="billing-plan-item-help" className="mt-1 block text-xs font-normal text-[#52736a]">{t("billingPlans.itemReferenceHelper")}</span>
            {draft.tenant_id && planItemsQuery.isPending ? <span role="status" className="mt-1 block text-xs font-normal text-[#52736a]">{t(draft.kind === "product" ? "billingPlans.productsLoading" : "billingPlans.servicesLoading")}</span> : null}
            {planItemsQuery.isError ? <span role="alert" className="mt-1 block text-xs font-normal text-[#b42318]">{errorMessage(planItemsQuery.error, t("billingPlans.itemsLoadFailed"))} <button type="button" className="underline" onClick={() => void planItemsQuery.refetch()}>{t("billingPlans.currencyRetry")}</button></span> : null}
            {draft.tenant_id && !planItemsQuery.isPending && !planItemsQuery.isError && itemOptions.length === 0 ? <span role="status" className="mt-1 block text-xs font-normal text-[#52736a]">{t(draft.kind === "product" ? "billingPlans.noProducts" : "billingPlans.noServices")}</span> : null}
          </PlanField>
          <PlanField label="Amount"><input type="number" min="0" step="0.0001" value={draft.amount} onChange={(event) => setDraft((current) => ({ ...current, amount: event.target.value }))} placeholder={t("billingPlans.amountPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("billingPlans.amountHelper")}</span></PlanField>
          <PlanField label="Currency"><SearchableSelectField value={draft.currency} options={currencyOptions} placeholder={t("billingPlans.currencyPlaceholder")} onChange={(value) => setDraft((current) => ({ ...current, currency: value }))} /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("billingPlans.currencyHelper")}</span></PlanField>
          <PlanField label="Interval"><select value={draft.interval} onChange={(event) => setDraft((current) => ({ ...current, interval: event.target.value as CreateBillingPlanInput["interval"] }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm"><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option><option value="year">Year</option></select><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("billingPlans.intervalHelper")}</span></PlanField>
          <PlanField label="Interval count"><input type="number" min={1} max={36} value={draft.interval_count} onChange={(event) => setDraft((current) => ({ ...current, interval_count: Number(event.target.value) }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm" /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("billingPlans.intervalCountHelper")}</span></PlanField>
        </div>
        {formError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{formError}</p> : null}
        <button type="button" disabled={createMutation.isPending || currencyOptions.length === 0 || !draft.tenant_id || planItemsQuery.isPending || planItemsQuery.isError || itemOptions.length === 0} onClick={() => { setFormError(null); setNotice(null); requestCreate(); }} className="mt-4 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{createMutation.isPending ? "Creating..." : "Review plan"}</button>
      </section>

      <section className={CARD} aria-labelledby="plans-title">
        <h2 id="plans-title" className="text-lg font-bold text-[#06201c]">Subscription plans</h2>
        <div className="mt-3 max-w-lg">
          <PlanField label={t("billingPlans.plansTenantLabel")}>
            <SearchableSelectField
              value={planTenantId}
              options={tenantOptions}
              placeholder={t("billingPlans.plansTenantPlaceholder")}
              onChange={(value) => { setPlanTenantId(value); setPlanOffset(0); }}
            />
          </PlanField>
        </div>
        {tenantsQuery.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("billingPlans.enterprisesLoading")}</p> : null}
        {tenantsQuery.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(tenantsQuery.error, t("billingPlans.enterprisesLoadFailed"))} <button type="button" className="underline" onClick={() => { void tenantsQuery.refetch(); }}>{t("billingPlans.currencyRetry")}</button></p> : null}
        {!planTenantId ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("billingPlans.plansTenantPrompt")}</p> : null}
        {planTenantId && plansQuery.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">Loading plans...</p> : null}
        {plansQuery.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(plansQuery.error, "Plans could not be loaded.")}</p> : null}
        {plansQuery.data ? <PlanTable plans={plansQuery.data.items} onRetire={(plan) => setPlanToRetire(plan)} retiring={retireMutation.isPending} /> : null}
        {plansQuery.data ? (
          <div className="mt-4 flex justify-between border-t border-[#edf3f0] pt-3 text-sm">
            <span>{planOffset === 0 ? "First page" : `Offset ${planOffset}`}</span>
            <div className="flex gap-2"><button type="button" disabled={planOffset === 0 || plansQuery.isFetching} onClick={() => setPlanOffset((value) => Math.max(0, value - PAGE_SIZE))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Previous</button><button type="button" disabled={plansQuery.isFetching || plansQuery.data.items.length < PAGE_SIZE} onClick={() => setPlanOffset((value) => value + PAGE_SIZE)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Next</button></div>
          </div>
        ) : null}
        {retireMutation.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(retireMutation.error, "Plan could not be retired.")}</p> : null}
      </section>
      <section className={CARD} aria-labelledby="subscriptions-title">
        <h2 id="subscriptions-title" className="text-lg font-bold text-[#06201c]">Active subscriptions</h2>
        {subscriptionsQuery.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">Loading subscriptions...</p> : null}
        {subscriptionsQuery.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{errorMessage(subscriptionsQuery.error, "Subscriptions could not be loaded.")}</p> : null}
        {subscriptionsQuery.data ? (
          <SubscriptionTable
            subscriptions={subscriptionsQuery.data.items}
            onView={(subscriptionId) => {
              setSelectedSubscriptionId(subscriptionId);
              setHistoryOffset(0);
              cancelSubscriptionMutation.reset();
              completeCycleMutation.reset();
            }}
          />
        ) : null}
        {subscriptionsQuery.data ? (
          <div className="mt-4 flex justify-between border-t border-[#edf3f0] pt-3 text-sm">
            <span>{subscriptionOffset === 0 ? "First page" : `Offset ${subscriptionOffset}`}</span>
            <div className="flex gap-2"><button type="button" disabled={subscriptionOffset === 0 || subscriptionsQuery.isFetching} onClick={() => setSubscriptionOffset((value) => Math.max(0, value - PAGE_SIZE))} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Previous</button><button type="button" disabled={subscriptionsQuery.isFetching || subscriptionsQuery.data.items.length < PAGE_SIZE} onClick={() => setSubscriptionOffset((value) => value + PAGE_SIZE)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">Next</button></div>
          </div>
        ) : null}
        {selectedSubscriptionId ? (
          <SubscriptionDetails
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
        title={t("billingPlans.confirmCreateTitle")}
        description={t("billingPlans.confirmCreateDescription", {
          name: draft.name.trim(),
          enterprise: selectedTenant,
          amount: `${draft.amount} ${draft.currency}`,
          interval: `${draft.interval_count} ${draft.interval}`,
        })}
        confirmLabel={t("billingPlans.confirmCreate")}
        cancelLabel={t("billingPlans.cancel")}
        pending={createMutation.isPending}
        error={createMutation.isError ? errorMessage(createMutation.error, "Plan could not be created.") : null}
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
    </div>
  );
}

type PlanFieldProps = { label: string; children: ReactNode };

/** Renders a labelled plan form field. */
function PlanField({ label, children }: PlanFieldProps) {
  return <label className="text-sm font-semibold text-[#31594d]">{label}{children}</label>;
}

/** Converts unknown request failures into safe display text. */
function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof CommerceApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

function PlanTable({ plans, onRetire, retiring }: { plans: readonly BillingPlan[]; onRetire: (plan: BillingPlan) => void; retiring: boolean }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="min-w-[900px] w-full text-left text-sm">
        <thead className="border-b border-[#e1ebe6] text-xs font-bold uppercase text-[#52736a]"><tr>{["Name", "Tenant", "Kind", "Amount", "Interval", "Status", "Actions"].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead>
        <tbody>{plans.length === 0 ? <tr><td colSpan={7} className="px-3 py-8 text-center text-sm text-[#52736a]">No plans found.</td></tr> : plans.map((plan) => (
          <tr key={plan.id} className="border-b border-[#edf3f0]"><td className="px-3 py-3 font-semibold">{plan.name}</td><td className="px-3 py-3"><ShortId value={plan.tenant_id} /></td><td className="px-3 py-3">{plan.kind === "product" ? "Product" : "Service"}</td><td className="px-3 py-3"><MoneyCell value={plan.amount} currency={plan.currency} /></td><td className="px-3 py-3">{plan.interval_count} {plan.interval}</td><td className="px-3 py-3">{plan.status ? plan.status.replace(/_/g, " ") : plan.active === false ? "Inactive" : "Active"}</td><td className="px-3 py-3"><button type="button" disabled={retiring} onClick={() => onRetire(plan)} className="rounded-full border border-[#e7c8c4] px-3 py-1.5 text-xs font-semibold text-[#a03a2f] disabled:opacity-60">Retire</button></td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function SubscriptionTable({ subscriptions, onView }: { subscriptions: readonly BillingSubscription[]; onView: (subscriptionId: string) => void }) {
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
              <td className="px-3 py-3">{subscription.customer_name?.trim() || subscription.customer_email?.trim() || (subscription.customer_user_id ? <ShortId value={subscription.customer_user_id} /> : "Customer")}</td>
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

function SubscriptionDetails({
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
    <div className="mt-5 rounded-xl border border-[#e1ebe6] bg-[#fbfdfc] p-4" aria-labelledby="subscription-detail-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="subscription-detail-title" className="text-base font-bold text-[#06201c]">{snapshot?.name || "Subscription details"}</h3>
          <p className="mt-1 text-xs capitalize text-[#52736a]">Status: {subscription.status.replace(/_/g, " ")}</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#31594d]">Close</button>
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Subscription ID</dt><dd className="mt-1"><ShortId value={subscription.id} /></dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Plan ID</dt><dd className="mt-1"><ShortId value={subscription.plan_id} /></dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Enterprise</dt><dd className="mt-1"><ShortId value={subscription.tenant_id} /></dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52736a]">Customer</dt><dd className="mt-1">{subscription.customer_name?.trim() || subscription.customer_email?.trim() || (subscription.customer_user_id ? <ShortId value={subscription.customer_user_id} /> : "Not supplied")}</dd></div>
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
        {history ? <SubscriptionHistoryTable cycles={history} isService={snapshot?.kind === "service"} onComplete={onCompleteCycle} completing={completingCycle} /> : null}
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

function SubscriptionHistoryTable({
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
