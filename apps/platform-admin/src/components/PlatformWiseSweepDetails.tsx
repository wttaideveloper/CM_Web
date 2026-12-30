"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getWiseSweep } from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformWiseErrorNotice from "./PlatformWiseErrorNotice";

/** Loads and presents one authoritative Wise sweep record in a detail drawer. */
export default function PlatformWiseSweepDetails({ sweepId, onClose }: { sweepId: string; onClose: () => void }) {
  const { t } = useTranslation("platform");
  const detailQuery = useQuery({
    queryKey: ["platform-commerce", "wise", "sweep", sweepId],
    queryFn: () => getWiseSweep(sweepId, platformCommerceRequest),
    retry: false,
    staleTime: 15_000,
  });
  const sweep = detailQuery.data;

  return (
    <aside className="fixed inset-0 z-40 flex justify-end bg-[#06201c]/35" aria-label={t("commerceWise.details.title")}>
      <section className="h-full w-full max-w-xl overflow-y-auto bg-white p-5 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="wise-sweep-details-title">
        <div className="flex items-start justify-between gap-3">
          <h2 id="wise-sweep-details-title" className="text-lg font-bold text-[#06201c]">{t("commerceWise.details.title")}</h2>
          <button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#1f6a58]">{t("commerceWise.history.close")}</button>
        </div>
        {detailQuery.isPending ? <p role="status" className="mt-4 text-sm text-[#52736a]">{t("commerceWise.history.loading")}</p> : null}
        {detailQuery.isError ? <div className="mt-4"><PlatformWiseErrorNotice error={detailQuery.error} /><button type="button" onClick={() => void detailQuery.refetch()} className="mt-3 rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#1f6a58]">{t("commerceWise.balances.retry")}</button></div> : null}
        {sweep ? (
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <DetailValue label={t("commerceWise.details.sweepId")} value={sweep.sweep_id} />
            <DetailValue label={t("commerceWise.history.statusLabel")} value={t(`commerceWise.history.statuses.${sweep.status}`)} />
            <DetailValue label={t("commerceWise.details.sourceAccount")} value={sweep.source_account_id} />
            <DetailValue label={t("commerceWise.details.sourceAmount")} value={`${sweep.source_amount} ${sweep.source_currency}`} />
            <DetailValue label={t("commerceWise.details.targetAmount")} value={`${sweep.target_amount} ${sweep.target_currency}`} />
            <DetailValue label={t("commerceWise.details.fee")} value={`${sweep.fee_amount} ${sweep.fee_currency}`} />
            <DetailValue label={t("commerceWise.details.exchangeRate")} value={sweep.exchange_rate} />
            <DetailValue label={t("commerceWise.details.movementId")} value={sweep.wise_movement_id ?? t("commerceWise.details.notAvailable")} />
            <DetailValue label={t("commerceWise.details.failure")} value={sweep.failure_message ?? t("commerceWise.details.notAvailable")} />
            <DetailValue label={t("commerceWise.details.note")} value={sweep.note ?? t("commerceWise.details.notAvailable")} />
            <DetailValue label={t("commerceWise.details.retryWindow")} value={sweep.retry_window_expires_at ? formatTimestamp(sweep.retry_window_expires_at) : t("commerceWise.details.notAvailable")} />
            <DetailValue label={t("commerceWise.details.created")} value={formatTimestamp(sweep.created_at)} />
            <DetailValue label={t("commerceWise.details.updated")} value={formatTimestamp(sweep.updated_at)} />
          </dl>
        ) : null}
      </section>
    </aside>
  );
}

function DetailValue({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-[#f7fbf8] p-3"><dt className="text-xs font-semibold uppercase tracking-wide text-[#52736a]">{label}</dt><dd className="mt-1 break-all text-sm text-[#06201c]">{value}</dd></div>;
}

function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value));
}
