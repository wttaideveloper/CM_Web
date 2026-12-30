"use client";

import { useQuery } from "@tanstack/react-query";
import { CommerceApiError, listProductCommissions, listServiceCommissions, type CommissionOverride } from "@ihp/commerce";
import { useState } from "react";
import { useTranslation } from "react-i18next";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;
type CommissionKind = "products" | "services";

/** Displays authenticated-tenant effective product and service commissions without edit controls. */
export default function EnterpriseCommissionReadOnlyCard({ accountId, tenantId, enterpriseId }: { accountId: string; tenantId: string; enterpriseId: string }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const [kind, setKind] = useState<CommissionKind>("products");
  const query = useQuery({
    queryKey: ["enterprise-commerce", accountId, tenantId, enterpriseId, "finance", "commissions", kind],
    queryFn: () => kind === "products"
      ? listProductCommissions({ offset: 0, limit: 100 }, REQUEST_OPTIONS)
      : listServiceCommissions({ offset: 0, limit: 100 }, REQUEST_OPTIONS),
    staleTime: 30_000,
    retry: (count, error) => !(error instanceof CommerceApiError && [401, 403, 404].includes(error.status)) && count < 1,
  });
  const rows = query.data?.items ?? [];
  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="enterprise-commission-readonly-title" aria-busy={query.isFetching}>
      <h2 id="enterprise-commission-readonly-title" className="text-base font-bold text-[#06201c]">{t("commissionReadOnlyTitle")}</h2>
      <p className="mt-1 text-sm text-[#52736a]">{t("commissionReadOnlyDescription")}</p>
      <div className="mt-3 flex gap-2" role="tablist" aria-label={t("commissionReadOnlyTabs")}>
        {(["products", "services"] as const).map((nextKind) => (
          <button key={nextKind} type="button" role="tab" aria-selected={kind === nextKind} onClick={() => setKind(nextKind)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${kind === nextKind ? "bg-[#1f6a58] text-white" : "border border-[#d7e5df]"}`}>
            {t(nextKind === "products" ? "commissionProducts" : "commissionServices")}
          </button>
        ))}
      </div>
      {query.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("loading")}</p> : null}
      {query.isError ? <div role="alert" className="mt-3 text-sm text-[#b42318]"><p>{t("commissionReadOnlyError")}</p><button type="button" onClick={() => void query.refetch()} className="mt-2 rounded-full border border-[#d7e5df] px-3 py-1.5">{t("retry")}</button></div> : null}
      {query.data ? rows.length ? (
        <div className="mt-3 space-y-2">
          {rows.map((entry) => <CommissionReadOnlyRow key={entry.product_id ?? entry.service_id ?? entry.name} item={entry} />)}
        </div>
      ) : <p className="mt-3 text-sm text-[#52736a]">{t("commissionReadOnlyEmpty")}</p> : null}
      <p className="mt-3 text-xs text-[#52736a]">{t("commissionReadOnlyScope")}</p>
    </section>
  );
}

function CommissionReadOnlyRow({ item }: { item: CommissionOverride }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const sourceKey = item.commission_source === "platform_default" ? "platformDefault" : item.commission_source;
  return (
    <article className="rounded-xl border border-[#edf3f0] p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="text-sm font-semibold text-[#06201c]">{item.name}</h3><p className="text-xs text-[#52736a]">{item.currency}</p></div>
        <span className="rounded-full bg-[#eef6f1] px-2.5 py-1 text-xs font-semibold">{t(`commissionSources.${sourceKey}`)}</span>
      </div>
      <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-[#52736a]">{t("effectiveCommissionPercent")}</dt><dd>{item.effective_commission_percent}%</dd></div>
        <div><dt className="text-xs text-[#52736a]">{t("effectiveCommissionFixed")}</dt><dd>{item.effective_commission_fixed_fee} {item.effective_commission_fixed_fee_currency}</dd></div>
        <div><dt className="text-xs text-[#52736a]">{t("effectiveCommissionBasis")}</dt><dd>{t(item.effective_commission_fixed_fee_basis === "per_order_line" ? "commissionPerOrderLine" : "commissionPerPayment")}</dd></div>
      </dl>
    </article>
  );
}
