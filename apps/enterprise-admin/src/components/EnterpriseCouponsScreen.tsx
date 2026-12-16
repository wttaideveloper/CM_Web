"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createCoupon,
  deleteCoupon,
  listCoupons,
  listCurrencies,
  updateCoupon,
  type CouponEditableFields,
  type CouponListParams,
  type CouponResponse,
} from "@ihp/commerce";
import { ConfirmationDialog, DateCell, MoneyCell, StatusPill } from "@ihp/ui";
import { useTranslation } from "react-i18next";

import { enterpriseRefundsInvoicesQueryKeys, hasEnterpriseFinanceScope, normalizeEnterpriseFinancePage, ENTERPRISE_FINANCE_PAGE_SIZE } from "@/lib/enterprise-refunds-invoices";
import { FinanceRecordError, FinanceRecordPager } from "./EnterpriseFinanceRecordStates";
import EnterpriseCouponEditor from "./EnterpriseCouponEditor";
import EnterpriseCouponRedemptions from "./EnterpriseCouponRedemptions";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;
type CouponStateFilter = "" | CouponResponse["state"];
type CouponAction = "toggle" | "delete";

/** Manages coupons for the authenticated Enterprise only. */
export default function EnterpriseCouponsScreen({ accountId, tenantId, enterpriseId }: { accountId: string | null; tenantId: string | null; enterpriseId: string }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [state, setState] = useState<CouponStateFilter>("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorCoupon, setEditorCoupon] = useState<CouponResponse | null>(null);
  const [redemptionsCoupon, setRedemptionsCoupon] = useState<CouponResponse | null>(null);
  const [actionCoupon, setActionCoupon] = useState<CouponResponse | null>(null);
  const [action, setAction] = useState<CouponAction>("toggle");
  const keys = useMemo(() => accountId && tenantId ? enterpriseRefundsInvoicesQueryKeys(accountId, tenantId, enterpriseId) : null, [accountId, tenantId, enterpriseId]);
  const params = useMemo<CouponListParams>(() => ({
    page,
    page_size: ENTERPRISE_FINANCE_PAGE_SIZE,
    search: search.trim() || undefined,
    state: state || undefined,
  }), [page, search, state]);
  const currenciesQuery = useQuery({
    queryKey: ["enterprise-commerce", tenantId ?? "", "coupon-currencies"],
    queryFn: () => listCurrencies(REQUEST_OPTIONS),
    enabled: Boolean(tenantId && enterpriseId),
    retry: false,
    staleTime: 30_000,
  });
  const query = useQuery({
    queryKey: keys ? keys.coupons.list(params) : ["enterprise-commerce", "coupons", params],
    queryFn: async () => {
      if (!tenantId) throw new Error(t("tenantUnavailable"));
      const response = await listCoupons(params, REQUEST_OPTIONS);
      if (response.items.some((coupon) => coupon.scope !== "enterprise" || coupon.tenant_id !== tenantId)) {
        throw new Error(t("couponTenantMismatch"));
      }
      return normalizeEnterpriseFinancePage<CouponResponse>(response, page, ENTERPRISE_FINANCE_PAGE_SIZE);
    },
    enabled: hasEnterpriseFinanceScope(accountId, tenantId, enterpriseId),
    staleTime: 15_000,
    retry: false,
  });
  const saveMutation = useMutation({
    mutationFn: (input: { couponId?: string; fields: CouponEditableFields }) => (
      input.couponId
        ? updateCoupon(input.couponId, input.fields, REQUEST_OPTIONS)
        : createCoupon(input.fields, REQUEST_OPTIONS)
    ),
    onSuccess: async () => {
      if (keys) await queryClient.invalidateQueries({ queryKey: keys.coupons.all });
      setEditorOpen(false);
      setEditorCoupon(null);
    },
  });
  const actionMutation = useMutation({
    mutationFn: async ({ coupon, action: nextAction }: { coupon: CouponResponse; action: CouponAction }) => {
      if (nextAction === "delete") await deleteCoupon(coupon.id, REQUEST_OPTIONS);
      else await updateCoupon(coupon.id, { is_active: !coupon.is_active }, REQUEST_OPTIONS);
    },
    onSuccess: async () => {
      if (keys) await queryClient.invalidateQueries({ queryKey: keys.coupons.all });
      setActionCoupon(null);
    },
  });

  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / ENTERPRISE_FINANCE_PAGE_SIZE));
  const openCreate = () => {
    saveMutation.reset();
    setEditorCoupon(null);
    setEditorOpen(true);
    setRedemptionsCoupon(null);
  };
  const openEdit = (coupon: CouponResponse) => {
    saveMutation.reset();
    setEditorCoupon(coupon);
    setEditorOpen(true);
    setRedemptionsCoupon(null);
  };
  const openAction = (coupon: CouponResponse, nextAction: CouponAction) => {
    actionMutation.reset();
    setActionCoupon(coupon);
    setAction(nextAction);
  };

  return (
    <main className="min-w-0 space-y-5 bg-white p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#52736a]">{t("couponsTitle")}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#06201c]">{t("couponsTitle")}</h1>
          <p className="mt-2 max-w-3xl text-sm text-[#52736a]">{t("couponsDescription")}</p>
        </div>
        <button type="button" disabled={!keys || saveMutation.isPending} onClick={openCreate} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">+ {t("couponCreate")}</button>
      </header>

      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponSearch")}
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} maxLength={100} placeholder={t("couponSearchPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal placeholder:text-[#52736a]" />
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponStatus")}
            <select value={state} onChange={(event) => { setState(event.target.value as CouponStateFilter); setPage(1); }} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal">
              <option value="">{t("couponAllStatuses")}</option>
              {(["active", "inactive", "scheduled", "expired", "used_up"] as const).map((value) => <option key={value} value={value}>{t(`couponStates.${value}`)}</option>)}
            </select>
          </label>
          <div className="flex items-end text-sm text-[#52736a]">{t("couponResultCount", { count: query.data?.total ?? 0 })}</div>
        </div>
        {query.isPending ? <p role="status" className="p-4 text-sm text-[#52736a]">{t("loading")}</p> : null}
        {query.isError ? <div className="mt-3"><FinanceRecordError error={query.error} onRetry={() => void query.refetch()} /></div> : null}
        {query.data ? (
          <>
            {query.data.items.length === 0 ? <p className="mt-4 rounded-xl border border-[#edf3f0] p-6 text-center text-sm text-[#52736a]">{t("couponNoCoupons")}</p> : (
              <div className="mt-4 overflow-x-auto" role="region" aria-label={t("couponsTitle")} tabIndex={0}>
                <table className="w-full min-w-[980px] text-left text-sm">
                  <thead className="border-y border-[#edf3f0] bg-[#fbfdfc] text-xs text-[#52736a]">
                    <tr><th scope="col" className="sticky left-0 z-10 bg-[#fbfdfc] px-3 py-3">{t("couponCode")}</th><th scope="col" className="px-3 py-3">{t("couponModules")}</th><th scope="col" className="px-3 py-3">{t("couponDiscount")}</th><th scope="col" className="px-3 py-3">{t("couponMinOrder")}</th><th scope="col" className="px-3 py-3">{t("couponStatus")}</th><th scope="col" className="px-3 py-3">{t("couponEndsAt")}</th><th scope="col" className="px-3 py-3">{t("couponUsage")}</th><th scope="col" className="px-3 py-3">{t("couponActions")}</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf3f0]">
                    {query.data.items.map((coupon) => (
                      <tr key={coupon.id}>
                        <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-3 font-semibold">{coupon.code}{coupon.name ? <span className="block text-xs font-normal text-[#52736a]">{coupon.name}</span> : null}</td>
                        <td className="px-3 py-3">{coupon.modules?.length ? coupon.modules.map((module) => t(`couponModule${module[0]!.toUpperCase()}${module.slice(1)}`)).join(", ") : t("couponAllModules")}</td>
                        <td className="px-3 py-3">{coupon.discount_type === "fixed" ? <MoneyCell value={coupon.value} currency={coupon.currency} /> : <>{coupon.value}%{coupon.max_discount ? ` (${t("couponMaxDiscountValue", { value: `${coupon.max_discount} ${coupon.currency ?? ""}` })})` : ""}</>}</td>
                        <td className="px-3 py-3">{coupon.min_order_amount !== null ? <MoneyCell value={coupon.min_order_amount} currency={coupon.currency} /> : "-"}</td>
                        <td className="px-3 py-3"><StatusPill status={coupon.state} label={t(`couponStates.${coupon.state}`)} /></td>
                        <td className="px-3 py-3">{coupon.ends_at ? <DateCell value={coupon.ends_at} /> : t("couponNoExpiry")}</td>
                        <td className="px-3 py-3 tabular-nums">
                          {coupon.times_redeemed} / {coupon.usage_limit ?? t("couponUnlimited")}
                          {coupon.per_customer_limit ? <span className="block text-xs text-[#52736a]">{t("couponPerCustomerUsage", { limit: coupon.per_customer_limit })}</span> : null}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => openEdit(coupon)} className="font-semibold text-[#1f6a58]">{t("couponEdit")}</button>
                            <button type="button" onClick={() => setRedemptionsCoupon(coupon)} className="font-semibold text-[#1f6a58]">{t("couponViewUsage")}</button>
                            <button type="button" onClick={() => openAction(coupon, "toggle")} className="font-semibold text-[#1f6a58]">{coupon.is_active ? t("couponDeactivate") : t("couponActivate")}</button>
                            <button type="button" onClick={() => openAction(coupon, "delete")} className="font-semibold text-[#b42318]">{t("couponDelete")}</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <FinanceRecordPager page={query.data.page} pageCount={pageCount} total={query.data.total} busy={query.isFetching} onPage={setPage} />
          </>
        ) : null}
      </section>

      {editorOpen ? (
        <EnterpriseCouponEditor
          coupon={editorCoupon ?? undefined}
          currencies={currenciesQuery.data?.items ?? []}
          currenciesLoading={currenciesQuery.isPending}
          currenciesError={currenciesQuery.isError}
          pending={saveMutation.isPending}
          serverError={saveMutation.error instanceof Error ? saveMutation.error.message : saveMutation.isError ? t("couponSaveFailed") : null}
          onCancel={() => { setEditorOpen(false); setEditorCoupon(null); }}
          onSave={(fields) => saveMutation.mutate({ couponId: editorCoupon?.id, fields })}
        />
      ) : null}

      {redemptionsCoupon ? <EnterpriseCouponRedemptions coupon={redemptionsCoupon} onClose={() => setRedemptionsCoupon(null)} /> : null}

      <ConfirmationDialog
        open={Boolean(actionCoupon)}
        title={action === "delete" ? t("couponDeleteTitle") : actionCoupon?.is_active ? t("couponDeactivateTitle") : t("couponActivateTitle")}
        description={action === "delete"
          ? t("couponDeleteDescription", { code: actionCoupon?.code ?? "" })
          : t("couponToggleDescription", { code: actionCoupon?.code ?? "", nextState: actionCoupon?.is_active ? t("couponStates.inactive") : t("couponStates.active") })}
        confirmLabel={action === "delete" ? t("couponDelete") : actionCoupon?.is_active ? t("couponDeactivate") : t("couponActivate")}
        cancelLabel={t("cancelEdit")}
        pending={actionMutation.isPending}
        error={actionMutation.error instanceof Error ? actionMutation.error.message : actionMutation.isError ? t("couponActionFailed") : null}
        onCancel={() => setActionCoupon(null)}
        onConfirm={() => { if (actionCoupon && !actionMutation.isPending) actionMutation.mutate({ coupon: actionCoupon, action }); }}
      />
    </main>
  );
}
