"use client";

import { useQuery } from "@tanstack/react-query";
import { CommerceApiError, getPayment, getPaymentEligibility, getPaymentGatewayTransactions, type PaymentResponse } from "@ihp/commerce";
import { useTranslation } from "react-i18next";

import { assertEnterprisePaymentTenant, enterprisePaymentQueryKeys, enterprisePaymentStatusLabel, formatEnterprisePaymentAmount, formatEnterprisePaymentDate, redactGatewayHistory } from "@/lib/enterprise-payments";
import { ShortId, StatusPill } from "@ihp/ui";
import EnterpriseCustomerDisplay from "./EnterpriseCustomerDisplay";
import EnterprisePaymentEligibilityFields from "./EnterprisePaymentEligibilityFields";
import EnterprisePaymentCancelAction from "./EnterprisePaymentCancelAction";

const ENTERPRISE_COMMERCE_REQUEST = { baseUrl: "/api/enterprise-commerce" } as const;

function formatGatewayProvider(value: string | null | undefined): string {
  if (!value?.trim()) return "—";
  return value.trim().replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function formatGatewayEvent(value: string): string {
  if (!value || value === "—") return "—";
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatGatewayStatus(value: string): string {
  if (!value || value === "—") return "—";
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatPurchaseType(value: string | null | undefined, fallback: string): string {
  const key = value?.trim().toLowerCase();
  if (!key) return fallback;
  const labels: Record<string, string> = {
    cart_order: "Product Order",
    service_order: "Service Booking",
    event_order: "Event Registration",
    training_order: "Training Enrollment",
    custom: "Custom Order",
  };
  return labels[key] ?? key.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatTaxType(value: string | null | undefined): string {
  const key = value?.trim().toLowerCase();
  if (!key) return "—";
  const labels: Record<string, string> = {
    cgst: "CGST",
    sgst: "SGST",
    igst: "IGST",
    utgst: "UTGST",
    gst: "GST",
    vat: "VAT",
    sales_tax: "Sales Tax",
  };
  return labels[key] ?? key.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatTaxRate(value: string | null | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed) return "—";
  return trimmed.endsWith("%") ? trimmed : `${trimmed}%`;
}

function formatExchangeRate(payment: PaymentResponse): string {
  if (payment.item_currency && payment.charge_currency && payment.item_currency === payment.charge_currency) {
    return "—";
  }
  const raw = payment.exchange_rate?.trim();
  if (!raw) return "—";
  const trimmed = raw.replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
  return `${payment.item_currency} 1 = ${trimmed} ${payment.charge_currency}`.trim();
}

type EnterprisePaymentDetailsPanelProps = {
  accountId: string;
  tenantId: string;
  enterpriseId: string;
  paymentId: string;
  onClose: () => void;
};

/** Displays Enterprise-scoped payment details and gateway history. */
export default function EnterprisePaymentDetailsPanel({ accountId, tenantId, enterpriseId, paymentId, onClose }: EnterprisePaymentDetailsPanelProps) {
  const { t } = useTranslation("enterpriseFinance");
  const keys = enterprisePaymentQueryKeys(accountId, tenantId, enterpriseId);
  const paymentQuery = useQuery({
    queryKey: keys.detail(paymentId),
    queryFn: async () => assertEnterprisePaymentTenant(await getPayment(paymentId, ENTERPRISE_COMMERCE_REQUEST), tenantId),
    staleTime: 15_000,
    retry: (failureCount, error) => !(error instanceof CommerceApiError && [401, 403, 404].includes(error.status)) && failureCount < 1,
  });
  const historyQuery = useQuery({
    queryKey: keys.history(paymentId),
    queryFn: () => getPaymentGatewayTransactions(paymentId, ENTERPRISE_COMMERCE_REQUEST),
    staleTime: 15_000,
    retry: (failureCount, error) => !(error instanceof CommerceApiError && [401, 403, 404].includes(error.status)) && failureCount < 1,
  });

  const eligibilityQuery = useQuery({
    queryKey: [...keys.detail(paymentId), "eligibility"],
    enabled: paymentQuery.isSuccess && Boolean(paymentId),
    queryFn: () => getPaymentEligibility(paymentId, ENTERPRISE_COMMERCE_REQUEST),
    staleTime: 30_000,
    retry: false,
  });

  return (
    <aside aria-label={t("details")} className="space-y-5 rounded-2xl border border-[#d7e5df] bg-white p-4 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="text-lg font-bold text-[#06201c]">{t("details")}</h2><p className="mt-1"><ShortId value={paymentId} /></p></div>
        <button type="button" onClick={onClose} className="rounded-lg border border-[#d7e5df] px-3 py-2 text-sm font-semibold text-[#31594d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">{t("closeDetails")}</button>
      </div>

      {paymentQuery.isLoading ? <p role="status" className="text-sm text-[#52736a]">{t("detailLoading")}</p> : null}
      {paymentQuery.isError ? <ErrorState message={errorMessage(paymentQuery.error, t("detailError"), t("signIn"), t("forbidden"))} onRetry={() => void paymentQuery.refetch()} retryLabel={t("retry")} /> : null}
      {paymentQuery.data ? <>
        <PaymentFields payment={paymentQuery.data} />
        <EnterprisePaymentCancelAction
          accountId={accountId}
          tenantId={tenantId}
          enterpriseId={enterpriseId}
          payment={paymentQuery.data}
        />
      </> : null}

      <section aria-labelledby="enterprise-payment-eligibility-heading" className="border-t border-[#edf3f0] pt-4">
        <h3 id="enterprise-payment-eligibility-heading" className="text-base font-bold text-[#06201c]">{t("payoutEligibilityHeading")}</h3>
        {eligibilityQuery.isLoading ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("eligibilityLoading")}</p> : null}
        {eligibilityQuery.isError ? <ErrorState message={errorMessage(eligibilityQuery.error, t("eligibilityError"), t("signIn"), t("forbidden"))} onRetry={() => void eligibilityQuery.refetch()} retryLabel={t("retry")} /> : null}
        {eligibilityQuery.data ? <EnterprisePaymentEligibilityFields value={eligibilityQuery.data} /> : null}
      </section>

      <section aria-labelledby="enterprise-gateway-history-heading" className="border-t border-[#edf3f0] pt-4">
        <h3 id="enterprise-gateway-history-heading" className="text-base font-bold text-[#06201c]">{t("history")}</h3>
        {historyQuery.isLoading ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("historyLoading")}</p> : null}
        {historyQuery.isError ? <ErrorState message={errorMessage(historyQuery.error, t("historyError"), t("signIn"), t("forbidden"))} onRetry={() => void historyQuery.refetch()} retryLabel={t("retry")} /> : null}
        {historyQuery.data !== undefined ? <GatewayHistory value={redactGatewayHistory(historyQuery.data)} emptyLabel={t("noHistory")} /> : null}
      </section>
    </aside>
  );
}

function PaymentFields({ payment }: { payment: PaymentResponse }) {
  const { t } = useTranslation("enterpriseFinance");
  const serviceFeeLabel = payment.service_fee_breakdown?.label.trim() || t("serviceFee");
  const fields: readonly (readonly [string, string])[] = [
    ["Customer", ""],
    [t("paymentStatus"), enterprisePaymentStatusLabel(payment.status, payment.status_label)],
    [t("purchaseTypeLabel"), formatPurchaseType(payment.purchase_type, t("noValue"))],
    [t("purchaseId"), payment.purchase_id || t("noValue")],
    [t("customerEmail"), payment.customer_email || t("noValue")],
    [t("customerId"), payment.customer_user_id || t("noValue")],
    [t("provider"), formatGatewayProvider(payment.provider)],
    [t("attempt"), String(payment.attempt_no)],
    [t("retryOf"), payment.retry_of_id || t("noValue")],
    [t("itemCurrency"), payment.item_currency || t("noValue")],
    [t("subtotal"), formatEnterprisePaymentAmount(payment.subtotal_amount, payment.item_currency)],
    [t("tax"), formatEnterprisePaymentAmount(payment.tax_amount, payment.item_currency)],
    ...(payment.service_fee_amount !== undefined && payment.service_fee_amount !== null
      ? [[serviceFeeLabel, formatEnterprisePaymentAmount(payment.service_fee_amount, payment.item_currency)] as const]
      : []),
    [t("taxExempt"), payment.is_tax_exempt ? "Yes" : "No"],
    [t("reverseCharge"), payment.reverse_charge ? "Yes" : "No"],
    [t("total"), formatEnterprisePaymentAmount(payment.total_amount, payment.item_currency)],
    [t("chargeCurrency"), payment.charge_currency || t("noValue")],
    [t("chargeSubtotal"), formatEnterprisePaymentAmount(payment.charge_subtotal, payment.charge_currency)],
    [t("chargeTax"), formatEnterprisePaymentAmount(payment.charge_tax, payment.charge_currency)],
    ...(payment.charge_service_fee !== undefined && payment.charge_service_fee !== null
      ? [[t("chargedServiceFee"), formatEnterprisePaymentAmount(payment.charge_service_fee, payment.charge_currency)] as const]
      : []),
    ...(payment.charge_service_fee_tax !== undefined && payment.charge_service_fee_tax !== null
      ? [[t("serviceFeeTax"), formatEnterprisePaymentAmount(payment.charge_service_fee_tax, payment.charge_currency)] as const]
      : []),
    ...(payment.service_fee_refundable === false ? [[t("serviceFeeRefundable"), t("no")] as const] : []),
    [t("chargeTotal"), formatEnterprisePaymentAmount(payment.charge_total, payment.charge_currency)],
    [t("exchangeRate"), formatExchangeRate(payment)],
    [t("baseAmount"), formatEnterprisePaymentAmount(payment.base_total, payment.base_currency)],
    [t("refunded"), formatEnterprisePaymentAmount(payment.refunded_amount, payment.charge_currency)],
    [t("refundable"), formatEnterprisePaymentAmount(payment.refundable_amount, payment.charge_currency)],
    [t("method"), payment.method_brand ? payment.method_brand.charAt(0).toUpperCase() + payment.method_brand.slice(1).toLowerCase() : "—"],
    [t("methodLastFour"), payment.method_last4 ? `•••• ${payment.method_last4}` : "—"],
    [t("createdAt"), formatEnterprisePaymentDate(payment.created_at)],
    [t("updatedAt"), formatEnterprisePaymentDate(payment.updated_at)],
  ];
  return <div className="space-y-5">
    {payment.needs_reconciliation ? (
      <div role="status" className="rounded-xl border border-[#f5d59c] bg-[#fffaf0] px-4 py-3 text-sm font-medium text-[#8a5300]">
        {t("needsReconciliation")}
      </div>
    ) : null}
    {payment.failure_message || payment.failure_code ? (
      <div role="alert" className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-4 py-3 text-sm text-[#8f3b2f]">
        <p className="font-semibold">{t("failureReason")}</p>
        <p className="mt-0.5">{[payment.failure_code, payment.failure_message].filter(Boolean).join(" — ")}</p>
      </div>
    ) : null}
    <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">{fields.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-[#06201c]">{label === "Customer" ? <EnterpriseCustomerDisplay record={payment} fallback={t("noValue")} /> : label === t("purchaseId") || label === t("customerId") || label === t("retryOf") ? <ShortId value={value === t("noValue") ? null : value} /> : value}</dd></div>)}</dl>
    {payment.tax_breakdown.length ? <section aria-labelledby="enterprise-tax-breakdown-heading"><h3 id="enterprise-tax-breakdown-heading" className="font-bold text-[#06201c]">{t("taxBreakdown")}</h3>
      <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[540px] text-left text-xs"><thead><tr>{[t("taxType"), t("taxName"), t("taxRate"), t("jurisdiction"), t("taxableAmount"), t("taxAmount")].map((label) => <th key={label} className="border-b border-[#e1ebe6] px-2 py-2">{label}</th>)}</tr></thead><tbody>{payment.tax_breakdown.map((row, index) => <tr key={`${row.tax_type}-${row.name}-${index}`}><td className="px-2 py-2">{formatTaxType(row.tax_type)}</td><td className="px-2 py-2">{row.name}</td><td className="px-2 py-2">{formatTaxRate(row.rate)}</td><td className="px-2 py-2">{[row.country, row.state].filter(Boolean).join(" · ")}</td><td className="px-2 py-2">{formatEnterprisePaymentAmount(row.taxable_amount, payment.item_currency)}</td><td className="px-2 py-2">{formatEnterprisePaymentAmount(row.tax_amount, payment.item_currency)}</td></tr>)}</tbody></table></div>
    </section> : null}

  </div>;
}

function historyRecords(value: unknown): Record<string, unknown>[] | null {
  if (Array.isArray(value)) return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
  if (value && typeof value === "object" && "items" in value && Array.isArray((value as { items?: unknown }).items)) {
    return (value as { items: unknown[] }).items.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
  }
  return null;
}

function historyText(row: Record<string, unknown>, keys: readonly string[], fallback: string): string {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (typeof val === "number" || typeof val === "boolean") return String(val);
  }
  return fallback;
}

function GatewayHistory({ value, emptyLabel }: { value: unknown; emptyLabel: string }) {
  const { t } = useTranslation("enterpriseFinance");
  if (value === null || value === undefined || (Array.isArray(value) && value.length === 0) || (typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0)) {
    return <p className="mt-2 text-sm text-[#52736a]">{emptyLabel}</p>;
  }
  const rows = historyRecords(value);
  if (rows && rows.length > 0) {
    return (
      <div className="mt-3 overflow-x-auto rounded-xl border border-[#e1ebe6]">
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead className="border-b border-[#e1ebe6] bg-[#fbfdfc] text-[#52736a]">
            <tr>
              <th scope="col" className="px-3 py-2">{t("gatewayEvent")}</th>
              <th scope="col" className="px-3 py-2">{t("paymentStatus")}</th>
              <th scope="col" className="px-3 py-2">{t("provider")}</th>
              <th scope="col" className="px-3 py-2">{t("gatewayRef")}</th>
              <th scope="col" className="px-3 py-2">{t("gatewayAmount")}</th>
              <th scope="col" className="px-3 py-2">{t("gatewayTimestamp")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#edf3f0] text-[#06201c]">
            {rows.map((row, index) => {
              const amount = historyText(row, ["amount", "charge_total", "total_amount"], "");
              const currency = historyText(row, ["currency", "charge_currency"], "");
              const rawTime = historyText(row, ["created_at", "timestamp", "occurred_at", "updated_at"], "");
              return (
                <tr key={historyText(row, ["id", "event_id", "gateway_reference"], String(index))}>
                  <td className="px-3 py-2 font-medium">{formatGatewayEvent(historyText(row, ["event_type", "type", "action", "kind"], "—"))}</td>
                  <td className="px-3 py-2"><StatusPill status={historyText(row, ["status", "state"], "unknown")} label={formatGatewayStatus(historyText(row, ["status", "state"], "—"))} /></td>
                  <td className="px-3 py-2 capitalize">{historyText(row, ["provider", "gateway"], "—")}</td>
                  <td className="max-w-44 break-all px-3 py-2 font-mono"><ShortId value={historyText(row, ["gateway_reference", "provider_reference", "external_id", "reference", "id"], "—")} /></td>
                  <td className="whitespace-nowrap px-3 py-2">{amount ? formatEnterprisePaymentAmount(amount, currency) : "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2">{rawTime ? formatEnterprisePaymentDate(rawTime) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
  return value && typeof value === "object" && !Array.isArray(value)
    ? (
      <dl className="mt-3 grid gap-2 rounded-xl border border-[#e1ebe6] bg-[#fbfdfc] p-3 text-xs sm:grid-cols-2">
        {Object.entries(value as Record<string, unknown>).map(([key, entry]) => (
          <div key={key} className="min-w-0">
            <dt className="font-semibold text-[#52736a]">{key.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}</dt>
            <dd className="mt-0.5 break-words text-[#06201c]">{entry === null || entry === undefined ? "—" : typeof entry === "boolean" ? (entry ? "Yes" : "No") : typeof entry === "object" ? "Structured record" : String(entry)}</dd>
          </div>
        ))}
      </dl>
    )
    : <p className="mt-3 text-sm text-[#52736a]">{emptyLabel}</p>;
}

function ErrorState({ message, onRetry, retryLabel }: { message: string; onRetry: () => void; retryLabel: string }) {
  return <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#8f3b2f]"><span>{message}</span><button type="button" onClick={onRetry} className="rounded-lg border border-[#d8a7a0] px-3 py-1.5 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{retryLabel}</button></div>;
}

function errorMessage(error: unknown, fallback: string, unauthorized: string, forbidden: string): string {
  if (error instanceof CommerceApiError && error.status === 401) return unauthorized;
  if (error instanceof CommerceApiError && error.status === 403) return forbidden;
  return fallback;
}
