"use client";

import Link from "next/link";

type RefundState = "refund_requested" | "refunded";
type RefundTarget = "registration" | "order";

/** Directs Event admins to the shared refund ledger instead of module-only refund endpoints. */
export default function EventRefundAction({ target, paymentId, refundState }: { eventId?: string; target?: RefundTarget; targetId?: string; paymentId?: string | null; refundState?: RefundState }) {
  const refundHref = paymentId
    ? `/admin/finance/refunds?payment_id=${encodeURIComponent(paymentId)}`
    : "/admin/finance/refunds";
  return (
    <div className="space-y-1">
      {refundState ? (
        <p className="max-w-56 text-xs text-[#8a5a00]" role="note">
          Event {target ?? "order"} status: {refundState.replace("_", " ")}. Verify financial progress in Refund Management; this status alone does not confirm money was returned.
        </p>
      ) : null}
      <Link href={refundHref} aria-label={`Manage ${target ?? "Event"} refunds`} className="whitespace-nowrap text-xs font-bold text-[#1f6a58] underline">
        Manage refunds
      </Link>
    </div>
  );
}
