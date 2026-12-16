"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteCoupon,
  listCoupons,
  listCurrencies,
  updateCoupon,
  createCoupon,
  type CouponEditableFields,
  type CouponListParams,
  type CouponResponse,
} from "@ihp/commerce";
import { ConfirmationDialog, DateCell, MoneyCell, StatusPill } from "@ihp/ui";
import { useTranslation } from "react-i18next";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformCouponEditor from "./PlatformCouponEditor";
import PlatformCouponRedemptions from "./PlatformCouponRedemptions";

const PAGE_SIZE = 20;
const card = "rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6";
type CouponScopeFilter = "" | "platform" | "enterprise";
type CouponStateFilter = "" | CouponResponse["state"];
type CouponAction = "toggle" | "delete";

/** Manages platform-wide and enterprise-specific coupons for Super Admins. */
export default function PlatformCouponsScreen() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const tenantsQuery = usePlatformEnterpriseTenants();
  const currenciesQuery = useQuery({
    queryKey: ["platform-commerce", "coupon-currencies"],
    queryFn: () => listCurrencies(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const enterpriseOptions = useMemo(() => (tenantsQuery.data?.items ?? []).map((tenant) => ({
    value: tenant.id,
    label: tenant.name,
    keywords: [tenant.id],
  })), [tenantsQuery.data?.items]);
  const enterpriseNames = useMemo(() => new Map(enterpriseOptions.map((option) => [option.value, option.label])), [enterpriseOptions]);
  const [scope, setScope] = useState<CouponScopeFilter>("");
  const [state, setState] = useState<CouponStateFilter>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorCoupon, setEditorCoupon] = useState<CouponResponse | null>(null);
  const [redemptionsCoupon, setRedemptionsCoupon] = useState<CouponResponse | null>(null);
  const [actionCoupon, setActionCoupon] = useState<CouponResponse | null>(null);
  const [action, setAction] = useState<CouponAction>("toggle");

  const params = useMemo<CouponListParams>(() => ({
    page,
    page_size: PAGE_SIZE,
    search: search.trim() || undefined,
    scope: scope || undefined,
    state: state || undefined,
  }), [page, search, scope, state]);
  const listQuery = useQuery({
    queryKey: ["platform-commerce", "coupons", params],
    queryFn: () => listCoupons(params, platformCommerceRequest),
    retry: false,
    staleTime: 15_000,
  });

  const saveMutation = useMutation({
    mutationFn: (input: { couponId?: string; fields: CouponEditableFields; scope?: "platform" | "enterprise"; tenantId?: string }) => {
      if (input.couponId) return updateCoupon(input.couponId, input.fields, platformCommerceRequest);
      if (input.scope === "enterprise" && !input.tenantId) throw new Error(t("coupons.enterpriseRequired"));
      return createCoupon({
        ...input.fields,
        scope: input.scope ?? "platform",
        ...(input.scope === "enterprise" ? { tenant_id: input.tenantId } : { tenant_ids: null }),
      }, platformCommerceRequest);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "coupons"] });
      setEditorOpen(false);
      setEditorCoupon(null);
    },
  });
  const actionMutation = useMutation({
    mutationFn: async ({ coupon, action: nextAction }: { coupon: CouponResponse; action: CouponAction }) => {
      if (nextAction === "delete") await deleteCoupon(coupon.id, platformCommerceRequest);
      else await updateCoupon(coupon.id, { is_active: !coupon.is_active }, platformCommerceRequest);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "coupons"] });
      setActionCoupon(null);
    },
  });

  const pageCount = Math.max(1, Math.ceil((listQuery.data?.total ?? 0) / PAGE_SIZE));
  const updateFilters = (next: { scope?: CouponScopeFilter; state?: CouponStateFilter; search?: string }) => {
    if (next.scope !== undefined) setScope(next.scope);
    if (next.state !== undefined) setState(next.state);
    if (next.search !== undefined) setSearch(next.search);
    setPage(1);
  };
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
    <div className="space-y-5">
      <section className={card} aria-labelledby="coupons-title">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 id="coupons-title" className="text-lg font-bold text-[#06201c]">{t("coupons.title")}</h2>
            <p className="mt-1 text-sm text-[#52736a]">{t("coupons.description")}</p>
          </div>
          <button type="button" disabled={saveMutation.isPending} onClick={openCreate} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">+ {t("coupons.createCoupon")}</button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.search")}
            <input value={search} onChange={(event) => updateFilters({ search: event.target.value })} maxLength={100} placeholder={t("coupons.searchPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm font-normal placeholder:text-[#52736a]" />
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.scope")}
            <select value={scope} onChange={(event) => updateFilters({ scope: event.target.value as CouponScopeFilter })} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal">
              <option value="">{t("coupons.allScopes")}</option>
              <option value="platform">{t("coupons.global")}</option>
              <option value="enterprise">{t("coupons.specificEnterprise")}</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.status")}
            <select value={state} onChange={(event) => updateFilters({ state: event.target.value as CouponStateFilter })} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal">
              <option value="">{t("coupons.allStatuses")}</option>
              {(["active", "inactive", "scheduled", "expired", "used_up"] as const).map((value) => <option key={value} value={value}>{t(`coupons.states.${value}`)}</option>)}
            </select>
          </label>
          <div className="flex items-end text-sm text-[#52736a]">{t("coupons.resultCount", { count: listQuery.data?.total ?? 0 })}</div>
        </div>
        {listQuery.isPending ? <div role="status" className="mt-4 h-20 animate-pulse rounded-xl bg-[#f4faf7]" /> : null}
        {listQuery.isError ? <div className="mt-4 flex items-center gap-3 text-sm text-[#b42318]" role="alert"><span>{t("coupons.loadFailed")}</span><button type="button" onClick={() => void listQuery.refetch()} className="font-semibold underline">{t("coupons.retry")}</button></div> : null}
        {listQuery.data ? (
          <>
            <div className="mt-4 overflow-x-auto" role="region" aria-label={t("coupons.title")} tabIndex={0}>
              <table className="min-w-[1020px] w-full text-left text-sm">
                <thead className="border-y border-[#e1ebe6] bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]">
                  <tr>
                    <th scope="col" className="sticky left-0 z-10 bg-[#f9fcfa] px-3 py-3">{t("coupons.code")}</th>
                    <th scope="col" className="px-3 py-3">{t("coupons.scope")}</th>
                    <th scope="col" className="px-3 py-3">{t("coupons.modules")}</th>
                    <th scope="col" className="px-3 py-3">{t("coupons.discount")}</th>
                    <th scope="col" className="px-3 py-3">{t("coupons.minOrder")}</th>
                    <th scope="col" className="px-3 py-3">{t("coupons.status")}</th>
                    <th scope="col" className="px-3 py-3">{t("coupons.endsAt")}</th>
                    <th scope="col" className="px-3 py-3">{t("coupons.usage")}</th>
                    <th scope="col" className="px-3 py-3">{t("coupons.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf3f0]">
                  {listQuery.data.items.length === 0 ? <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-[#52736a]">{t("coupons.noCoupons")}</td></tr> : listQuery.data.items.map((coupon) => (
                    <tr key={coupon.id}>
                      <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-3 font-semibold">{coupon.code}{coupon.name ? <span className="block text-xs font-normal text-[#52736a]">{coupon.name}</span> : null}</td>
                      <td className="px-3 py-3">
                        {coupon.scope === "platform"
                          ? coupon.tenant_ids?.length
                            ? t("coupons.limitedToEnterprises", { count: coupon.tenant_ids.length })
                            : t("coupons.global")
                          : enterpriseNames.get(coupon.tenant_id ?? "") ?? coupon.tenant_id ?? t("coupons.specificEnterprise")}
                      </td>
                      <td className="px-3 py-3">{coupon.modules?.length ? coupon.modules.map((module) => t(`coupons.module.${module}`)).join(", ") : t("coupons.allModules")}</td>
                      <td className="px-3 py-3 tabular-nums">{coupon.discount_type === "fixed" ? <MoneyCell value={coupon.value} currency={coupon.currency} /> : <>{coupon.value}%{coupon.max_discount ? ` (${t("coupons.maxDiscountValue", { value: `${coupon.max_discount} ${coupon.currency ?? ""}` })})` : ""}</>}</td>
                      <td className="px-3 py-3 tabular-nums">{coupon.min_order_amount !== null ? <MoneyCell value={coupon.min_order_amount} currency={coupon.currency} /> : "-"}</td>
                      <td className="px-3 py-3"><StatusPill status={coupon.state} label={t(`coupons.states.${coupon.state}`)} /></td>
                      <td className="px-3 py-3">{coupon.ends_at ? <DateCell value={coupon.ends_at} /> : t("coupons.noExpiry")}</td>
                      <td className="px-3 py-3 tabular-nums">
                        {coupon.times_redeemed} / {coupon.usage_limit ?? t("coupons.unlimited")}
                        {coupon.per_customer_limit ? <span className="block text-xs text-[#52736a]">{t("coupons.perCustomerUsage", { limit: coupon.per_customer_limit })}</span> : null}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => openEdit(coupon)} className="font-semibold text-[#1f6a58]">{t("coupons.edit")}</button>
                          <button type="button" onClick={() => setRedemptionsCoupon(coupon)} className="font-semibold text-[#1f6a58]">{t("coupons.viewUsage")}</button>
                          <button type="button" onClick={() => openAction(coupon, "toggle")} className="font-semibold text-[#1f6a58]">{coupon.is_active ? t("coupons.deactivate") : t("coupons.activate")}</button>
                          <button type="button" onClick={() => openAction(coupon, "delete")} className="font-semibold text-[#b42318]">{t("coupons.delete")}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pageCount > 1 ? <div className="mt-4 flex items-center justify-end gap-3"><button type="button" disabled={page <= 1 || listQuery.isFetching} onClick={() => setPage((current) => current - 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">{t("coupons.previous")}</button><span className="text-xs text-[#52736a]">{t("coupons.pageOf", { page, pageCount })}</span><button type="button" disabled={page >= pageCount || listQuery.isFetching} onClick={() => setPage((current) => current + 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">{t("coupons.next")}</button></div> : null}
          </>
        ) : null}
      </section>

      {editorOpen ? (
        <PlatformCouponEditor
          coupon={editorCoupon ?? undefined}
          enterpriseOptions={enterpriseOptions}
          enterprisesLoading={tenantsQuery.isPending}
          enterprisesError={tenantsQuery.isError}
          currencies={currenciesQuery.data?.items ?? []}
          currenciesLoading={currenciesQuery.isPending}
          currenciesError={currenciesQuery.isError}
          pending={saveMutation.isPending}
          serverError={saveMutation.error instanceof Error ? saveMutation.error.message : saveMutation.isError ? t("coupons.saveFailed") : null}
          onCancel={() => { setEditorOpen(false); setEditorCoupon(null); }}
          onSave={(fields, nextScope, tenantId) => saveMutation.mutate({
            couponId: editorCoupon?.id,
            fields,
            scope: nextScope,
            tenantId,
          })}
        />
      ) : null}

      {redemptionsCoupon ? <PlatformCouponRedemptions coupon={redemptionsCoupon} onClose={() => setRedemptionsCoupon(null)} /> : null}

      <ConfirmationDialog
        open={Boolean(actionCoupon)}
        title={action === "delete" ? t("coupons.deleteTitle") : actionCoupon?.is_active ? t("coupons.deactivateTitle") : t("coupons.activateTitle")}
        description={action === "delete"
          ? t("coupons.deleteDescription", { code: actionCoupon?.code ?? "" })
          : t("coupons.toggleDescription", { code: actionCoupon?.code ?? "", nextState: actionCoupon?.is_active ? t("coupons.states.inactive") : t("coupons.states.active") })}
        confirmLabel={action === "delete" ? t("coupons.delete") : actionCoupon?.is_active ? t("coupons.deactivate") : t("coupons.activate")}
        cancelLabel={t("currencyForms.cancel")}
        pending={actionMutation.isPending}
        error={actionMutation.error instanceof Error ? actionMutation.error.message : actionMutation.isError ? t("coupons.actionFailed") : null}
        onCancel={() => setActionCoupon(null)}
        onConfirm={() => { if (actionCoupon && !actionMutation.isPending) actionMutation.mutate({ coupon: actionCoupon, action }); }}
      />
    </div>
  );
}
