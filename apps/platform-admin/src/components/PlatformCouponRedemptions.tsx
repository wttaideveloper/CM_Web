"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listCouponRedemptions, type CouponResponse } from "@ihp/commerce";
import { DateCell, MoneyCell } from "@ihp/ui";
import { useTranslation } from "react-i18next";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";

const PAGE_SIZE = 20;
const PURCHASE_TYPE_KEYS: Record<string, string> = {
  cart_order: "product",
  product: "product",
  service_order: "service",
  service: "service",
  event_order: "event",
  event: "event",
  training_order: "training",
  training: "training",
};

/** Displays paginated reservations, paid uses, and releases for one coupon. */
export default function PlatformCouponRedemptions({ coupon, onClose }: { coupon: CouponResponse; onClose: () => void }) {
  const { t } = useTranslation("platform");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["platform-commerce", "coupons", coupon.id, "redemptions", page],
    queryFn: () => listCouponRedemptions(coupon.id, { page, page_size: PAGE_SIZE }, platformCommerceRequest),
    retry: false,
    staleTime: 15_000,
  });
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="coupon-redemptions-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="coupon-redemptions-title" className="text-lg font-bold text-[#06201c]">{t("coupons.redemptionsTitle", { code: coupon.code })}</h2>
        <button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#31594d]">{t("coupons.close")}</button>
      </div>
      {query.isPending ? <p role="status" className="mt-4 text-sm text-[#52736a]">{t("coupons.loadingRedemptions")}</p> : null}
      {query.isError ? <p role="alert" className="mt-4 text-sm text-[#b42318]">{t("coupons.redemptionsFailed")}</p> : null}
      {query.data ? (
        <>
          {query.data.items.length === 0 ? <p className="mt-4 text-sm text-[#52736a]">{t("coupons.noRedemptions")}</p> : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-y border-[#edf3f0] bg-[#fbfdfc] text-xs text-[#52736a]">
                  <tr><th className="px-3 py-3">{t("coupons.payment")}</th><th className="px-3 py-3">{t("coupons.purchase")}</th><th className="px-3 py-3">{t("coupons.discount")}</th><th className="px-3 py-3">{t("coupons.chargeDiscount")}</th><th className="px-3 py-3">{t("coupons.redemptionStatus")}</th><th className="px-3 py-3">{t("coupons.created")}</th></tr>
                </thead>
                <tbody className="divide-y divide-[#edf3f0]">
                  {query.data.items.map((redemption) => (
                    <tr key={redemption.id}>
                      <td className="px-3 py-3"><code title={redemption.payment_id}>{redemption.payment_id.slice(0, 8)}...</code></td>
                      <td className="px-3 py-3">{t(`coupons.purchaseTypes.${PURCHASE_TYPE_KEYS[redemption.purchase_type] ?? "other"}`, { defaultValue: redemption.purchase_type })} - <code title={redemption.purchase_id}>{redemption.purchase_id.slice(0, 8)}...</code></td>
                      <td className="px-3 py-3"><MoneyCell value={redemption.discount_amount} currency={redemption.item_currency} /></td>
                      <td className="px-3 py-3"><MoneyCell value={redemption.charge_discount} currency={redemption.charge_currency} /></td>
                      <td className="px-3 py-3">{t(`coupons.redemptionStates.${redemption.status}`, { defaultValue: redemption.status })}</td>
                      <td className="px-3 py-3"><DateCell value={redemption.created_at} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pageCount > 1 ? <div className="mt-4 flex items-center justify-end gap-3"><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">{t("coupons.previous")}</button><span className="text-xs text-[#52736a]">{t("coupons.pageOf", { page, pageCount })}</span><button type="button" disabled={page >= pageCount} onClick={() => setPage((current) => current + 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">{t("coupons.next")}</button></div> : null}
        </>
      ) : null}
    </section>
  );
}
