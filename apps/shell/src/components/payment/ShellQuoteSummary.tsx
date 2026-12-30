"use client";

import { useTranslation } from "react-i18next";

/** Optional backend tax calculation metadata rendered with a quote. */
export interface ShellQuoteTaxSummary {
  provider?: string;
  tax_source?: string;
  calculation_id?: string | null;
  tax_exempt?: boolean;
  reverse_charge?: boolean;
  service_fee?: string;
  grand_total?: string;
}

/** Buyer service-fee details returned by the checkout quote API. */
export interface ShellQuoteServiceFeeBreakdown {
  label: string;
  rate_percent: string;
  fixed_amount: string;
  taxable: boolean;
  source: string;
}

export interface ShellQuoteSummaryData {
  gateway: string;
  item_currency?: string;
  charge_currency: string;
  exchange_rate?: string | number;
  rate_updated_at?: string | null;
  subtotal_amount?: string | number;
  tax_amount?: string | number;
  total_amount?: string | number;
  charge_subtotal?: string | number;
  charge_tax: string | number;
  charge_total: string | number;
  service_fee_amount?: string | null;
  charge_service_fee?: string | null;
  charge_service_fee_tax?: string | null;
  service_fee_refundable?: boolean;
  service_fee_breakdown?: ShellQuoteServiceFeeBreakdown | null;
  tax_breakdown?: readonly Record<string, unknown>[];
  tax?: ShellQuoteTaxSummary | null;
  warnings?: readonly string[];
  quote_expires_at?: string | null;
}

/** Displays backend-calculated quote, FX, and tax values without recalculating them. */
export default function ShellQuoteSummary({ quote }: { quote: ShellQuoteSummaryData }) {
  const { t } = useTranslation("shell");
  const taxProvider = quote.tax?.provider === "stripe_tax"
    ? t("paymentFlow.taxProviderStripe")
    : quote.tax?.provider === "manual"
      ? t("paymentFlow.taxProviderManual")
      : null;
  const taxSource = quote.tax?.tax_source === "third_party"
    ? t("paymentFlow.taxSourceThirdParty")
    : quote.tax?.tax_source === "manual_fallback"
      ? t("paymentFlow.taxSourceManualFallback")
      : quote.tax?.tax_source === "manual"
        ? t("paymentFlow.taxSourceManual")
        : null;
  const calculationId = quote.tax?.calculation_id?.trim();
  const serviceFeeLabel = quote.service_fee_breakdown?.label.trim()
    || t("paymentFlow.platformServiceFeeFallback");
  const hasServiceFee = quote.service_fee_amount !== null && quote.service_fee_amount !== undefined
    || quote.charge_service_fee !== null && quote.charge_service_fee !== undefined;
  const quoteTotal = quote.tax?.grand_total ?? quote.total_amount;
  const hasTaxSummary = Boolean(
    taxProvider ||
    taxSource ||
    calculationId ||
    quote.tax?.tax_exempt === true ||
    quote.tax?.reverse_charge === true,
  );
  return (
    <div className="space-y-3">
      {quote.gateway === "test" ? (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs font-semibold text-amber-900">
          {t("paymentFlow.testModeBanner")}
        </p>
      ) : null}
      <dl className="grid gap-1 text-sm">
        {quote.item_currency ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.itemCurrency")}</dt><dd>{quote.item_currency}</dd></div> : null}
        <div className="flex justify-between gap-4"><dt>{t("paymentFlow.chargeCurrency")}</dt><dd>{quote.charge_currency}</dd></div>
        {quote.exchange_rate !== undefined ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.exchangeRate")}</dt><dd>{quote.exchange_rate}</dd></div> : null}
        {quote.rate_updated_at ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.rateUpdatedAt")}</dt><dd>{quote.rate_updated_at}</dd></div> : null}
        {quote.subtotal_amount !== undefined ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.subtotal")}</dt><dd>{quote.item_currency ?? ""} {quote.subtotal_amount}</dd></div> : null}
        {quote.tax_amount !== undefined ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.tax")}</dt><dd>{quote.item_currency ?? ""} {quote.tax_amount}</dd></div> : null}
        {quoteTotal !== undefined ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.total")}</dt><dd>{quote.item_currency ?? ""} {quoteTotal}</dd></div> : null}
        {hasServiceFee ? <div className="flex justify-between gap-4"><dt>{serviceFeeLabel}</dt><dd>
          {quote.charge_service_fee !== null && quote.charge_service_fee !== undefined
            ? <>{quote.charge_currency} {quote.charge_service_fee}{quote.service_fee_amount !== null && quote.service_fee_amount !== undefined ? <span className="ml-1 text-xs text-[#52736a]">({quote.item_currency ?? ""} {quote.service_fee_amount})</span> : null}</>
            : <>{quote.item_currency ?? ""} {quote.service_fee_amount}</>}
        </dd></div> : null}
        {isPositiveDecimalString(quote.charge_service_fee_tax) ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.chargeServiceFeeTax")}</dt><dd>{quote.charge_currency} {quote.charge_service_fee_tax}</dd></div> : null}
        {quote.charge_subtotal !== undefined ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.chargeSubtotal")}</dt><dd>{quote.charge_currency} {quote.charge_subtotal}</dd></div> : null}
        <div className="flex justify-between gap-4"><dt>{t("paymentFlow.chargeTax")}</dt><dd>{quote.charge_currency} {quote.charge_tax}</dd></div>
        <div className="flex justify-between gap-4 font-semibold"><dt>{t("paymentFlow.chargeTotal")}</dt><dd>{quote.charge_currency} {quote.charge_total}</dd></div>
        {quote.quote_expires_at ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.quoteExpires")}</dt><dd>{quote.quote_expires_at}</dd></div> : null}
      </dl>
      {quote.service_fee_refundable === false ? <p role="note" className="rounded-lg border border-[#e1ebe6] bg-[#f9fcfa] p-2 text-xs text-[#52736a]">{t("paymentFlow.serviceFeeNonRefundable")}</p> : null}
      {quote.tax_breakdown?.length ? (
        <div>
          <p className="text-xs font-bold text-[#31594d]">{t("paymentFlow.taxBreakdown")}</p>
          <ul className="mt-1 list-disc pl-5 text-xs text-[#52736a]">
            {quote.tax_breakdown.map((row, index) => (
              <li key={`${String(row.name ?? row.tax_type ?? "tax")}-${index}`}>
                {String(row.name ?? row.tax_type ?? "Tax")}: {String(row.tax_amount ?? "0")} {quote.charge_currency}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {hasTaxSummary ? (
        <section className="rounded-lg border border-[#e1ebe6] bg-white p-3" aria-label={t("paymentFlow.taxSummary")}>
          <p className="text-xs font-bold text-[#31594d]">{t("paymentFlow.taxSummary")}</p>
          <dl className="mt-2 grid gap-1 text-xs text-[#52736a]">
            {taxProvider ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.taxProvider")}</dt><dd>{taxProvider}</dd></div> : null}
            {taxSource ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.taxSource")}</dt><dd>{taxSource}</dd></div> : null}
            {quote.tax?.service_fee !== undefined ? <div className="flex justify-between gap-4"><dt>{serviceFeeLabel}</dt><dd>{quote.item_currency ?? ""} {quote.tax.service_fee}</dd></div> : null}
            {calculationId ? <div className="flex justify-between gap-4"><dt>{t("paymentFlow.taxCalculationId")}</dt><dd className="break-all font-mono">{calculationId}</dd></div> : null}
          </dl>
          {quote.tax?.tax_exempt === true || quote.tax?.reverse_charge === true ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {quote.tax.tax_exempt === true ? <span className="rounded-full bg-[#eef6f1] px-2 py-1 text-xs font-semibold text-[#31594d]">{t("paymentFlow.taxExemptBadge")}</span> : null}
              {quote.tax.reverse_charge === true ? <span className="rounded-full bg-[#eef6f1] px-2 py-1 text-xs font-semibold text-[#31594d]">{t("paymentFlow.reverseChargeBadge")}</span> : null}
            </div>
          ) : null}
        </section>
      ) : null}
      {quote.warnings?.length ? (
        <div role="status">
          <p className="text-xs font-bold text-[#31594d]">{t("paymentFlow.warnings")}</p>
          <ul className="mt-1 list-disc pl-5 text-xs text-[#7f2f28]">
            {quote.warnings.map((warning, index) => <li key={`${warning}-${index}`}>{warning}</li>)}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function isPositiveDecimalString(value: string | null | undefined): boolean {
  if (!value || !/^\d+(?:\.\d+)?$/.test(value)) return false;
  return value.replace(".", "").split("").some((digit) => digit !== "0");
}
