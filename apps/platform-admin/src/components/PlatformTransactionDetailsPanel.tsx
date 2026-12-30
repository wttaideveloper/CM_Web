"use client";

import { useQuery } from "@tanstack/react-query";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import { formatMoneyCellValue, ShortId, StatusPill } from "@ihp/ui";
import {
  getPayment,
  type PaymentResponse,
} from "@ihp/commerce";

import { getPaymentStatusLabel, getTransactionActionLabel } from "./platform-transactions";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { PaymentReviewActions } from "./PlatformTransactionReviewActions";
import { useTranslation } from "react-i18next";
import PlatformPaymentCancelAction from "./PlatformPaymentCancelAction";
import PlatformPaymentClearingPanel from "./PlatformPaymentClearingPanel";
import {
  DetailField,
  DetailReferenceField,
  DownloadInvoiceButton,
  formatDateTime,
  formatLabel,
  PaymentLines,
  TaxBreakdown,
} from "./PlatformTransactionDetailsParts";

export default function PlatformTransactionDetailsPanel({ paymentId, onClose }: { paymentId: string; onClose: () => void }) {
  const query = useQuery({ queryKey: ["platform-commerce", "payments", "detail", paymentId], queryFn: () => getPayment(paymentId, platformCommerceRequest), retry: false, staleTime: 30_000 });
  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" role="region" aria-labelledby="payment-detail-title" aria-busy={query.isFetching}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="payment-detail-title" className="text-lg font-bold text-[#06201c]">Payment details</h2>
          <p className="mt-1 text-sm text-[#52736a]">Payment <ShortId value={paymentId} /></p>
        </div>
        <button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#52736a]">Close</button>
      </div>
      {query.isPending ? <p className="mt-4 text-sm text-[#52736a]" role="status">Loading payment details...</p> : null}
      {query.isError ? <p className="mt-4 text-sm text-[#b42318]" role="alert">Payment details could not be loaded.</p> : null}
      {query.data ? <PaymentDetails payment={query.data} /> : null}
    </section>
  );
}
function PaymentDetails({ payment }: { payment: PaymentResponse }) {
  const tenantsQuery = usePlatformEnterpriseTenants();
  const tenantName = payment.tenant_id ? tenantsQuery.data?.items?.find((tenant) => tenant.id === payment.tenant_id)?.name : null;
  const { t } = useTranslation("platform");
  const serviceFeeLabel = payment.service_fee_breakdown?.label.trim() || t("paymentDetails.platformServiceFee");
  const fields = [
    ["Purchase type", formatLabel(payment.purchase_type)],
    ["Original amount", formatMoneyCellValue(payment.total_amount, payment.item_currency) ?? "Not supplied"],
    ["Charged amount", formatMoneyCellValue(payment.charge_total, payment.charge_currency) ?? "Not supplied"],
    ["Tax amount", formatMoneyCellValue(payment.tax_amount, payment.item_currency) ?? "Not supplied"],
    ["Charged tax", formatMoneyCellValue(payment.charge_tax, payment.charge_currency) ?? "Not supplied"],
    ...(payment.service_fee_amount !== undefined && payment.service_fee_amount !== null
      ? [[serviceFeeLabel, formatMoneyCellValue(payment.service_fee_amount, payment.item_currency) ?? "Not supplied"] as const]
      : []),
    ...(payment.charge_service_fee !== undefined && payment.charge_service_fee !== null
      ? [[t("paymentDetails.chargedServiceFee"), formatMoneyCellValue(payment.charge_service_fee, payment.charge_currency) ?? "Not supplied"] as const]
      : []),
    ...(payment.charge_service_fee_tax !== undefined && payment.charge_service_fee_tax !== null
      ? [[t("paymentDetails.platformServiceFeeTax"), formatMoneyCellValue(payment.charge_service_fee_tax, payment.charge_currency) ?? "Not supplied"] as const]
      : []),
    ["Tax exempt", payment.is_tax_exempt ? "Yes" : "No"],
    ["Reverse charge", payment.reverse_charge ? "Yes" : "No"],
    ["Base-currency amount", formatMoneyCellValue(payment.base_total, payment.base_currency) ?? "Not supplied"],
    ["Exchange rate", formatExchangeRate(payment)],
    ["Refunded amount", formatMoneyCellValue(payment.refunded_amount, payment.charge_currency) ?? "Not supplied"],
    ["Refundable amount", formatMoneyCellValue(payment.refundable_amount, payment.charge_currency) ?? "Not supplied"],
    ["Gateway / provider", formatLabel(payment.provider)],
    ["Payment attempt", String(payment.attempt_no)],
    ["Created at", formatDateTime(payment.created_at)],
    ...(payment.service_fee_refundable === false ? [[t("paymentDetails.serviceFeeRefundable"), t("paymentDetails.no")] as const] : []),
  ] as const;
  const customerName = payment.customer_name?.trim() || payment.user_name?.trim() || payment.buyer_name?.trim() || "Not supplied";
  const customerEmail = payment.customer_email?.trim() || payment.email?.trim() || "Not supplied";

  return (
    <div className="space-y-4">
      {payment.needs_reconciliation ? (
        <div role="status" className="rounded-xl border border-[#f5d59c] bg-[#fffaf0] px-4 py-3 text-sm font-medium text-[#8a5300]">
          This payment is flagged for reconciliation while gateway confirmation is pending.
        </div>
      ) : null}
      {payment.failure_message || payment.failure_code ? (
        <div role="alert" className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-4 py-3 text-sm text-[#8f3b2f]">
          <p className="font-semibold">Failure reason</p>
          <p className="mt-0.5">{[payment.failure_code, payment.failure_message].filter(Boolean).join(" — ")}</p>
        </div>
      ) : null}

      <section aria-labelledby="payment-summary-title">
        <h3 id="payment-summary-title" className="text-sm font-bold uppercase tracking-wide text-[#52736a]">Payment summary</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-[#31594d]">Status</span><StatusPill status={payment.status} label={getPaymentStatusLabel(payment)} /></div>
        <dl className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <DetailReferenceField label="Payment ID" value={payment.id} />
          <DetailReferenceField label="Purchase reference" value={payment.purchase_id} />
          <DetailField label="Customer name" value={customerName} />
          <DetailField label="Customer email" value={customerEmail} />
          <div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">Enterprise</dt><dd className="mt-1 text-sm text-[#31594d]">{tenantName ?? (payment.tenant_id ? "Enterprise" : "Not supplied")}{payment.tenant_id ? <span className="mt-1 block"><ShortId value={payment.tenant_id} /></span> : null}</dd></div>
          <DetailField label="Invoice" value={payment.invoice_id ? "Issued" : payment.status === "failed" ? "Not issued (payment failed)" : "Not issued yet"} />
          {payment.invoice_id ? <DetailReferenceField label="Invoice ID" value={payment.invoice_id} /> : null}
          <PaymentPurchaseSummary payment={payment} />
          {fields.map(([label, value]) => <DetailField key={label} label={label} value={value} />)}
        </dl>
      </section>

      {(payment.actions ?? []).length > 0 ? (
        <section aria-labelledby="payment-actions-title">
          <h3 id="payment-actions-title" className="text-sm font-bold uppercase tracking-wide text-[#52736a]">Eligible actions</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {(payment.actions ?? []).filter((action) => action !== "download_invoice" && action !== "cancel").map((action) => (
              <span key={action} className="inline-flex rounded-full bg-[#f1f5f3] px-3 py-1 text-xs font-semibold text-[#31594d]">
                {getTransactionActionLabel(action)}
              </span>
            ))}
            <PlatformPaymentCancelAction payment={payment} />
            {(payment.actions ?? []).includes("download_invoice") && payment.invoice_id ? <DownloadInvoiceButton invoiceId={payment.invoice_id} /> : null}
          </div>
        </section>
      ) : null}

      {(payment.actions ?? []).includes("resolve") ? <PaymentReviewActions payment={payment} /> : null}
      <PlatformPaymentClearingPanel paymentId={payment.id} paymentStatus={payment.status} />
      <TaxBreakdown payment={payment} />
      <PaymentTaxSnapshot payment={payment} />
      <PaymentLines payment={payment} />
    </div>
  );
}

function PaymentPurchaseSummary({ payment }: { payment: PaymentResponse }) {
  const firstLine = payment.lines[0];
  const additionalCount = Math.max(0, payment.lines.length - 1);
  return (
    <div className="rounded-xl border border-[#edf3f0] bg-white p-3">
      <dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">What the customer bought</dt>
      <dd className="mt-1 text-sm font-medium text-[#31594d]">{firstLine?.description || formatLabel(payment.purchase_type)}</dd>
      {firstLine ? <dd className="mt-1 text-xs text-[#52736a]">Quantity: {firstLine.quantity} · {formatLabel(firstLine.category)}</dd> : null}
      {additionalCount > 0 ? <dd className="mt-1 text-xs text-[#52736a]">+ {additionalCount} more items</dd> : null}
    </div>
  );
}

function PaymentTaxSnapshot({ payment }: { payment: PaymentResponse }) {
  const record = payment as unknown as {
    tax_snapshot?: { provider?: string; calculation_id?: string; tax_source?: string } | null;
    tax_source?: string | null;
  };
  const snapshot = record.tax_snapshot;
  if (!snapshot) return null;
  return (
    <section aria-labelledby="payment-tax-snapshot-title">
      <h3 id="payment-tax-snapshot-title" className="text-sm font-bold uppercase tracking-wide text-[#52736a]">Tax snapshot</h3>
      <dl className="mt-2 grid gap-3 sm:grid-cols-3">
        <DetailField label="Provider" value={formatLabel(snapshot.provider)} />
        <DetailField label="Calculation ID" value={snapshot.calculation_id ?? "Not supplied"} />
        <DetailField label="Tax source" value={formatLabel(record.tax_source ?? snapshot.tax_source)} />
      </dl>
    </section>
  );
}

function formatExchangeRate(payment: PaymentResponse): string {
  if (payment.item_currency && payment.charge_currency && payment.item_currency === payment.charge_currency) {
    return "1.00 (Same currency)";
  }
  const raw = payment.exchange_rate?.trim();
  if (!raw) return "—";
  return `${payment.item_currency} 1 = ${raw} ${payment.charge_currency}`.trim();
}
