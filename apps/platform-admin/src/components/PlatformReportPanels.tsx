"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { MoneyCell } from "@ihp/ui";
import {
  CommerceApiError,
  getCommerceAuditHistory,
  getCurrencyReport,
  getExchangeRateReport,
  getPaymentReport,
  getReconciliationReport,
  getReconciliationRun,
  getReconciliationRuns,
  getRefundReport,
  getSettlementReport,
  getTaxReport,
  isCommerceUuid,
  omitReportFields,
  shouldGroupBaseCurrencyTotals,
  type AuditEntryResponse,
  type CommerceRecord,
} from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { buildReportParams, formatReportEnumValue, getReportTruncation, getSafeReportFields, reportEndpointPaths, reportErrorKey, reportFieldLabel, reportQueryPolicy, type AppliedReportFilters, type ReportCategory } from "./platform-reports";
import PlatformTaxReportTable from "./PlatformTaxReportTable";

const PAGE_SIZE = 25;
const card = "rounded-2xl border border-[#e1ebe6] bg-white shadow-sm";
const BASE_CURRENCY_AGGREGATE_FIELDS = ["base_collected", "base_refunded", "base_tax", "base_total", "base_amount", "total_tax_base"] as const;
const ENTERPRISE_NAME_FIELDS = new Set(["tenant_name", "enterprise_name", "merchant_name"]);
const EMPTY_ENTERPRISE_NAMES: ReadonlyMap<string, string> = new Map();
const ReportEnterpriseNamesContext = createContext<ReadonlyMap<string, string>>(EMPTY_ENTERPRISE_NAMES);

/** Loads only the currently selected report category from the authenticated read-only BFF. */
export function PlatformReportPanel({ category, filters, enterpriseNames = EMPTY_ENTERPRISE_NAMES }: { category: ReportCategory; filters: AppliedReportFilters; enterpriseNames?: ReadonlyMap<string, string> }) {
  let panel: ReactNode = null;
  switch (category) {
    case "payments": panel = <PaymentReport filters={filters} />; break;
    case "refunds": panel = <RefundReport filters={filters} />; break;
    case "settlements": panel = <SettlementReport filters={filters} />; break;
    case "currencies": panel = <CurrencyReport filters={filters} />; break;
    case "exchange-rates": panel = <ExchangeRateReport filters={filters} />; break;
    case "tax": panel = <TaxReport filters={filters} />; break;
    case "reconciliation": panel = <ReconciliationPanel filters={filters} />; break;
    case "finance-audit": panel = <AuditReport filters={filters} />; break;
  }
  return <ReportEnterpriseNamesContext.Provider value={enterpriseNames}>{panel}</ReportEnterpriseNamesContext.Provider>;
}

function PaymentReport({ filters }: { filters: AppliedReportFilters }) {
  const [page, setPage] = useState(1);
  const { t } = useTranslation("platform");
  const params = buildReportParams("payments", filters, page, PAGE_SIZE);
  const query = useQuery({ queryKey: ["platform-commerce", "report", reportEndpointPaths.payments[0], params], queryFn: () => getPaymentReport(params, platformCommerceRequest), ...reportQueryPolicy });
  const mixedBaseCurrencies = query.data
    ? shouldGroupBaseCurrencyTotals(query.data.mixed_base_currencies, query.data.rows, query.data.base_currency, query.data.total_rows)
    : false;
  return <PagedReport titleKey="paymentsTitle" query={query} rows={query.data?.rows} totals={query.data?.totals} currency={query.data?.base_currency} total={query.data?.total_rows} page={page} pageSize={query.data?.page_size ?? PAGE_SIZE} onPage={setPage} note={mixedBaseCurrencies ? undefined : t("commerceReports.paymentStoredValuesNote")} mixedBaseCurrencies={mixedBaseCurrencies} totalsByBaseCurrency={query.data?.totals_by_base_currency} rowFieldLabels={{ exchange_rate: t("commerceReports.itemToChargeRate"), base_currency: t("commerceReports.storedBaseCurrency"), base_total: t("commerceReports.storedBaseTotal") }} />;
}

function RefundReport({ filters }: { filters: AppliedReportFilters }) {
  const [page, setPage] = useState(1);
  const { t } = useTranslation("platform");
  const params = buildReportParams("refunds", filters, page, PAGE_SIZE);
  const query = useQuery({ queryKey: ["platform-commerce", "report", reportEndpointPaths.refunds[0], params], queryFn: () => getRefundReport(params, platformCommerceRequest), ...reportQueryPolicy });
  const mixedBaseCurrencies = query.data
    ? shouldGroupBaseCurrencyTotals(query.data.mixed_base_currencies, query.data.rows, query.data.base_currency, query.data.total_rows)
    : false;
  return <PagedReport titleKey="refundsTitle" query={query} rows={query.data?.rows} totals={query.data?.totals} currency={query.data?.base_currency} total={query.data?.total_rows} page={page} pageSize={query.data?.page_size ?? PAGE_SIZE} onPage={setPage} mixedBaseCurrencies={mixedBaseCurrencies} totalsByBaseCurrency={query.data?.totals_by_base_currency} rowFieldLabels={{ base_currency: t("commerceReports.storedBaseCurrency"), base_amount: t("commerceReports.storedBaseAmount") }} />;
}

function SettlementReport({ filters }: { filters: AppliedReportFilters }) {
  const [page, setPage] = useState(1);
  const params = buildReportParams("settlements", filters, page, PAGE_SIZE);
  const query = useQuery({ queryKey: ["platform-commerce", "report", reportEndpointPaths.settlements[0], params], queryFn: () => getSettlementReport(params, platformCommerceRequest), ...reportQueryPolicy });
  return <PagedReport titleKey="settlementsTitle" query={query} rows={query.data?.rows} totals={query.data?.totals} total={query.data?.total_rows} page={page} pageSize={query.data?.page_size ?? PAGE_SIZE} onPage={setPage} />;
}

function CurrencyReport({ filters }: { filters: AppliedReportFilters }) {
  const params = buildReportParams("currencies", filters);
  const query = useQuery({ queryKey: ["platform-commerce", "report", reportEndpointPaths.currencies[0], params], queryFn: () => getCurrencyReport(params, platformCommerceRequest), ...reportQueryPolicy });
  const mixedBaseCurrencies = query.data
    ? shouldGroupBaseCurrencyTotals(query.data.mixed_base_currencies, query.data.rows, query.data.base_currency, query.data.rows.length)
    : false;
  return <ReportQuerySection titleKey="currenciesTitle" query={query} rows={query.data?.rows} totals={query.data?.totals} currency={query.data?.base_currency} mixedBaseCurrencies={mixedBaseCurrencies} totalsByBaseCurrency={query.data?.totals_by_base_currency} />;
}

function ExchangeRateReport({ filters }: { filters: AppliedReportFilters }) {
  const { t } = useTranslation("platform");
  const params = buildReportParams("exchange-rates", filters);
  const query = useQuery({ queryKey: ["platform-commerce", "report", reportEndpointPaths["exchange-rates"][0], params], queryFn: () => getExchangeRateReport(params, platformCommerceRequest), ...reportQueryPolicy });
  const truncation = query.data ? getReportTruncation(query.data.total_rows, query.data.rows.length) : null;
  return <div className="space-y-3">
    {truncation ? <p role="status" className="rounded-xl border border-[#f1d6a5] bg-[#fff9ed] px-4 py-3 text-sm text-[#7a4d0b]">
      {t("commerceReports.exchangeRateRowsTruncated", truncation)}
    </p> : null}
    <ReportQuerySection titleKey="exchangeRatesTitle" query={query} rows={query.data?.rows} totals={query.data ? { total_rows: query.data.total_rows } : undefined} currency={query.data?.base_currency} secondaryRows={query.data?.summary} secondaryTitle="exchangeRateSummary" />
  </div>;
}

function TaxReport({ filters }: { filters: AppliedReportFilters }) {
  const { t } = useTranslation("platform");
  const params = buildReportParams("tax", filters);
  const query = useQuery({ queryKey: ["platform-commerce", "report", reportEndpointPaths.tax[0], params], queryFn: () => getTaxReport(params, platformCommerceRequest), ...reportQueryPolicy });
  const mixedBaseCurrencies = query.data
    ? shouldGroupBaseCurrencyTotals(query.data.mixed_base_currencies, query.data.rows, query.data.base_currency, query.data.rows.length)
    : false;
  return <section className={`${card} p-5`} aria-labelledby="report-taxTitle">
    <h2 id="report-taxTitle" className="text-lg font-bold text-[#06201c]">{t("commerceReports.taxTitle")}</h2>
    <QueryFeedback query={query} label={t("commerceReports.taxTitle")} />
    {query.data ? <>
      <ReportTotals totals={{ total_tax_base: query.data.total_tax_base }} currency={query.data.base_currency} mixedBaseCurrencies={mixedBaseCurrencies} totalsByBaseCurrency={query.data.totals_by_base_currency} />
      <PlatformTaxReportTable rows={query.data.rows} groupBy={query.data.group_by} />
    </> : null}
  </section>;
}

function ReconciliationPanel({ filters }: { filters: AppliedReportFilters }) {
  const params = buildReportParams("reconciliation", filters);
  const query = useQuery({ queryKey: ["platform-commerce", "report", reportEndpointPaths.reconciliation[0], params], queryFn: () => getReconciliationReport(params, platformCommerceRequest), ...reportQueryPolicy });
  return <div className="space-y-4"><ReportQuerySection titleKey="reconciliationSummaryTitle" query={query} rows={query.data?.rows} totals={query.data?.totals} secondaryRows={query.data?.by_issue} secondaryTitle="reconciliationByIssue" /><ReconciliationRunsPanel /></div>;
}

function ReconciliationRunsPanel() {
  const { t } = useTranslation("platform");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const params = { page, page_size: PAGE_SIZE };
  const query = useQuery({ queryKey: ["platform-commerce", reportEndpointPaths.reconciliation[1], params], queryFn: () => getReconciliationRuns(params, platformCommerceRequest), ...reportQueryPolicy });
  const details = useQuery({ queryKey: ["platform-commerce", reportEndpointPaths.reconciliation[2], selectedId], queryFn: () => getReconciliationRun(selectedId!, {}, platformCommerceRequest), enabled: Boolean(selectedId && isCommerceUuid(selectedId)), ...reportQueryPolicy });
  return <section className={`${card} p-5`} aria-labelledby="reconciliation-runs-title"><h3 id="reconciliation-runs-title" className="text-lg font-bold text-[#06201c]">{t("commerceReports.reconciliationRunsTitle")}</h3><p className="mt-1 text-sm text-[#52736a]">{t("commerceReports.reconciliationRunsDescription")}</p><QueryFeedback query={query} label={t("commerceReports.reconciliationRunsTitle")} />
    {query.data ? <><RecordTable rows={query.data.items as unknown as readonly CommerceRecord[]} empty={t("commerceReports.noRuns")} />{query.data.total > PAGE_SIZE ? <Pager page={page} pageSize={PAGE_SIZE} total={query.data.total} onPage={setPage} disabled={query.isFetching} /> : null}</> : null}
    {query.data?.items.map((run) => <button key={run.id} type="button" disabled={!isCommerceUuid(run.id)} onClick={() => setSelectedId(run.id)} className="mr-2 mt-3 rounded-full border border-[#d7e5df] px-3 py-1.5 text-sm font-semibold text-[#1f6a58] disabled:opacity-50" title={run.id}>{t("commerceReports.viewRun", { id: shortenReportIdentifier(run.id) })}</button>)}
    {selectedId ? <section className="mt-4 rounded-xl border border-[#edf3f0] p-4" aria-labelledby="reconciliation-run-detail-title"><div className="flex justify-between gap-2"><h4 id="reconciliation-run-detail-title" className="font-bold">{t("commerceReports.runDetails")}</h4><button type="button" onClick={() => setSelectedId(null)} className="text-sm underline">{t("commerceReports.close")}</button></div><QueryFeedback query={details} label={t("commerceReports.runDetails")} />{details.data ? <><RecordTable rows={[details.data as unknown as CommerceRecord]} empty={t("commerceReports.noRunDetails")} /><RecordTable rows={details.data.items ?? []} empty={t("commerceReports.noRunItems")} /></> : null}</section> : null}
  </section>;
}

function AuditReport({ filters }: { filters: AppliedReportFilters }) {
  const [page, setPage] = useState(1);
  const params = buildReportParams("finance-audit", filters, page, PAGE_SIZE);
  const query = useQuery({ queryKey: ["platform-commerce", reportEndpointPaths["finance-audit"][0], params], queryFn: () => getCommerceAuditHistory(params, platformCommerceRequest), ...reportQueryPolicy });
  return <AuditQuerySection query={query} page={page} pageSize={query.data?.page_size ?? PAGE_SIZE} onPage={setPage} />;
}

function AuditQuerySection({ query, page, pageSize, onPage }: { query: ReturnType<typeof useQuery<Awaited<ReturnType<typeof getCommerceAuditHistory>>>>; page: number; pageSize: number; onPage: (page: number) => void }) {
  const { t } = useTranslation("platform");
  const records = query.data?.items.map(safeAuditRecord) ?? [];
  return <section className={`${card} p-5`} aria-labelledby="finance-audit-title"><h2 id="finance-audit-title" className="text-lg font-bold text-[#06201c]">{t("commerceReports.auditTitle")}</h2><p className="mt-1 text-sm text-[#52736a]">{t("commerceReports.auditDescription")}</p><QueryFeedback query={query} label={t("commerceReports.auditTitle")} />{query.data ? <><RecordTable rows={records} empty={t("commerceReports.noAudit")} compactActorIdentity /><Pager page={query.data.page || page} pageSize={query.data.page_size || pageSize} total={query.data.total} onPage={onPage} disabled={query.isFetching} /></> : null}</section>;
}

function safeAuditRecord(entry: AuditEntryResponse): CommerceRecord {
  const record: Record<string, string | number | boolean | null> = {
    action: entry.action,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id ?? null,
    tenant_id: entry.tenant_id ?? null,
    actor_id: entry.actor_id ?? null,
    actor_name: entry.actor_name ?? (entry.actor_role?.toLowerCase() === "system" ? "Automated system" : null),
    actor_role: entry.actor_role ?? null,
    reason: entry.reason ?? null,
    created_at: entry.created_at,
  };
  for (const [key, value] of Object.entries(entry.before ?? {})) if (/^(status|payment_status|refund_status|settlement_status)$/i.test(key) && ["string", "number", "boolean"].includes(typeof value)) record[`before_${key}`] = value as string | number | boolean;
  for (const [key, value] of Object.entries(entry.after ?? {})) if (/^(status|payment_status|refund_status|settlement_status)$/i.test(key) && ["string", "number", "boolean"].includes(typeof value)) record[`after_${key}`] = value as string | number | boolean;
  return record;
}

function PagedReport({ titleKey, query, rows, totals, currency, total, page, pageSize, onPage, note, mixedBaseCurrencies = false, totalsByBaseCurrency, rowFieldLabels }: { titleKey: string; query: ReportQuery; rows?: readonly CommerceRecord[]; totals?: CommerceRecord; currency?: string | null; total?: number; page: number; pageSize: number; onPage: (page: number) => void; note?: string; mixedBaseCurrencies?: boolean; totalsByBaseCurrency?: readonly CommerceRecord[]; rowFieldLabels?: Readonly<Record<string, string>> }) {
  const { t } = useTranslation("platform");
  return <section className={`${card} p-5`} aria-labelledby={`report-${titleKey}`}><h2 id={`report-${titleKey}`} className="text-lg font-bold text-[#06201c]">{t(`commerceReports.${titleKey}`)}</h2><QueryFeedback query={query} label={t(`commerceReports.${titleKey}`)} />{rows ? <><ReportTotals totals={totals} currency={currency} mixedBaseCurrencies={mixedBaseCurrencies} totalsByBaseCurrency={totalsByBaseCurrency} />{note ? <p className="mb-3 text-xs leading-5 text-[#52736a]">{note}</p> : null}<RecordTable rows={rows} empty={t("commerceReports.emptyRows")} fieldLabels={rowFieldLabels} /><Pager page={page} pageSize={pageSize} total={total ?? rows.length} onPage={onPage} disabled={query.isFetching} /></> : null}</section>;
}

function ReportQuerySection({ titleKey, query, rows, totals, currency, secondaryRows, secondaryTitle, mixedBaseCurrencies = false, totalsByBaseCurrency }: { titleKey: string; query: ReportQuery; rows?: readonly CommerceRecord[]; totals?: CommerceRecord; currency?: string | null; secondaryRows?: readonly CommerceRecord[]; secondaryTitle?: string; mixedBaseCurrencies?: boolean; totalsByBaseCurrency?: readonly CommerceRecord[] }) {
  const { t } = useTranslation("platform");
  return <section className={`${card} p-5`} aria-labelledby={`report-${titleKey}`}><h2 id={`report-${titleKey}`} className="text-lg font-bold text-[#06201c]">{t(`commerceReports.${titleKey}`)}</h2><QueryFeedback query={query} label={t(`commerceReports.${titleKey}`)} />{rows ? <><ReportTotals totals={totals} currency={currency} mixedBaseCurrencies={mixedBaseCurrencies} totalsByBaseCurrency={totalsByBaseCurrency} /><RecordTable rows={rows} empty={t("commerceReports.emptyRows")} />{secondaryRows ? <div className="mt-5"><h3 className="mb-2 font-semibold text-[#06201c]">{t(`commerceReports.${secondaryTitle}`)}</h3><RecordTable rows={secondaryRows} empty={t("commerceReports.emptyRows")} /></div> : null}</> : null}</section>;
}

function ReportTotals({ totals, currency, mixedBaseCurrencies, totalsByBaseCurrency }: { totals?: CommerceRecord; currency?: string | null; mixedBaseCurrencies: boolean; totalsByBaseCurrency?: readonly CommerceRecord[] }) {
  const { t } = useTranslation("platform");
  const visibleTotals = mixedBaseCurrencies && totals ? omitReportFields(totals, BASE_CURRENCY_AGGREGATE_FIELDS) : totals;
  const currencyGroups = mixedBaseCurrencies ? totalsByBaseCurrency ?? [] : [];
  return <>
    <TotalsRecord totals={visibleTotals} currency={mixedBaseCurrencies ? undefined : currency ?? undefined} />
    {mixedBaseCurrencies ? <p className="my-3 rounded-lg bg-[#fff8eb] p-3 text-sm text-[#805000]" role="status">{t("commerceReports.mixedBaseCurrencyTotals")}</p> : null}
    {currencyGroups.length ? <div className="mt-4"><h3 className="mb-2 text-sm font-bold text-[#31594d]">{t("commerceReports.totalsByBaseCurrency")}</h3><div className="grid gap-3 sm:grid-cols-2">{currencyGroups.map((group, index) => {
      const baseCurrency = typeof group.base_currency === "string" ? group.base_currency : undefined;
      return <div key={baseCurrency ?? index} className="rounded-xl border border-[#edf3f0] p-3"><TotalsRecord totals={omitReportFields(group, ["base_currency"])} currency={baseCurrency} /></div>;
    })}</div></div> : null}
  </>;
}

function TotalsRecord({ totals, currency }: { totals?: CommerceRecord; currency?: string }) {
  const { t } = useTranslation("platform");
  const enterpriseNames = useContext(ReportEnterpriseNamesContext);
  const fields = totals ? getSafeReportFields(totals) : [];
  return <>{currency ? <p className="my-3 text-sm text-[#52736a]">{t("commerceReports.accountingCurrency", { currency })}</p> : null}{fields.length ? <dl className="my-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{fields.map(([key, value]) => <div key={key} className="rounded-lg border border-[#edf3f0] p-3"><dt className="text-xs font-semibold text-[#52736a]">{reportFieldLabel(key)}</dt><dd className="mt-1 break-words text-sm font-semibold text-[#06201c]">{renderReportCell(key, value, totals ?? {}, enterpriseNames, currency)}</dd></div>)}</dl> : null}</>;
}

function RecordTable({ rows, empty, fieldLabels, compactActorIdentity = false }: { rows: readonly CommerceRecord[]; empty: string; fieldLabels?: Readonly<Record<string, string>>; compactActorIdentity?: boolean }) {
  const { t } = useTranslation("platform");
  const enterpriseNames = useContext(ReportEnterpriseNamesContext);
  const hasEnterpriseId = rows.some((row) => typeof row.tenant_id === "string" || typeof row.enterprise_id === "string");
  const fields = [...new Set(rows.flatMap((row) => getSafeReportFields(row).map(([key]) => key)))]
    .filter((field) => (!hasEnterpriseId || !ENTERPRISE_NAME_FIELDS.has(field)) && !(compactActorIdentity && field === "actor_id"));
  if (!rows.length) return <p className="rounded-xl bg-[#f9fcfa] p-5 text-sm text-[#52736a]">{empty}</p>;
  if (!fields.length) return <p className="rounded-xl bg-[#f9fcfa] p-5 text-sm text-[#52736a]">{t("commerceReports.noDisplayableFields")}</p>;
  return <div className="overflow-x-auto rounded-xl border border-[#edf3f0]"><table className="min-w-full text-left text-sm"><caption className="sr-only">{t("commerceReports.recordsCaption")}</caption><thead className="bg-[#f9fcfa] text-xs font-semibold text-[#52736a]"><tr>{fields.map((field) => <th key={field} scope="col" className="whitespace-nowrap px-4 py-3">{fieldLabels?.[field] ?? reportFieldLabel(field)}</th>)}</tr></thead><tbody>{rows.map((row, index) => { const values = new Map(getSafeReportFields(row)); return <tr key={String(row.id ?? index)} className="border-t border-[#edf3f0] hover:bg-[#fbfdfc]">{fields.map((field) => <td key={field} className={`${field === "reason" ? "min-w-[14rem] max-w-[22rem] whitespace-normal break-words" : "whitespace-nowrap"} px-4 py-3`}>{compactActorIdentity && field === "actor_name" && typeof row.actor_id === "string" ? <div><span className="block">{values.get(field) ?? "—"}</span><span className="block font-mono text-[10px] text-[#7f9d94]" title={row.actor_id}>{shortenReportIdentifier(row.actor_id)}</span></div> : renderReportCell(field, values.get(field), row, enterpriseNames)}</td>)}</tr>; })}</tbody></table></div>;
}

const REPORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZoneName: "short",
});
const REPORT_DATE_ONLY_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function renderReportCell(
  field: string,
  value: string | undefined,
  row: CommerceRecord,
  enterpriseNames: ReadonlyMap<string, string>,
  fallbackCurrency?: string,
) {
  if (field === "tenant_id" || field === "enterprise_id") {
    const idValue = typeof row[field] === "string" ? row[field] : value && value !== "—" ? value : undefined;
    const directName = [row.tenant_name, row.enterprise_name, row.merchant_name]
      .find((candidate): candidate is string => typeof candidate === "string" && candidate.trim().length > 0)?.trim();
    const enterpriseName = directName ?? (idValue ? enterpriseNames.get(idValue) : undefined);
    if (!enterpriseName && !idValue) return "—";
    const short = idValue ? shortenReportIdentifier(idValue) : undefined;
    return <div title={idValue}>{enterpriseName ? <><span className="block">{enterpriseName}</span>{short ? <span className="block font-mono text-[10px] font-normal text-[#7f9d94]">{short}</span> : null}</> : <span className="font-mono text-xs text-[#31594d]">{short}</span>}</div>;
  }
  if (!value) return "—";
  if ((field === "id" || field.endsWith("_id") || field === "reference") && isCommerceUuid(value)) {
    const short = shortenReportIdentifier(value);
    return <span className="font-mono text-xs text-[#31594d]" title={value}>{short}</span>;
  }
  if (field.endsWith("_at") || field.endsWith("_date") || ["date", "date_from", "date_to", "timestamp", "period_start", "period_end"].includes(field)) {
    const parsed = Date.parse(value);
    if (Number.isNaN(parsed)) return <span className="text-[#52736a]">{value}</span>;
    const date = new Date(parsed);
    const hasTime = /[T ]\d{1,2}:\d{2}/.test(value);
    return <span className="text-[#52736a]">{hasTime ? REPORT_DATE_FORMATTER.format(date) : REPORT_DATE_ONLY_FORMATTER.format(date)}</span>;
  }
  if (typeof row[field] === "boolean" || ["resolved", "tax_exempt", "reverse_charge"].includes(field)) {
    return ["true", "yes"].includes(value.toLowerCase()) ? "Yes" : ["false", "no"].includes(value.toLowerCase()) ? "No" : value;
  }
  if (field === "status" || field.endsWith("_status")) {
    const normalized = value.toLowerCase();
    const tone = ["succeeded", "paid", "completed", "cleared", "matched", "resolved", "active"].includes(normalized)
      ? "bg-[#e8f6ee] text-[#167550]"
      : ["failed", "rejected", "cancelled", "canceled", "expired", "mismatch", "missing", "duplicate"].includes(normalized)
        ? "bg-[#fff1f0] text-[#b42318]"
        : "bg-[#fff8eb] text-[#9a5b00]";
    const label = formatReportEnumValue(field, value);
    return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{label}</span>;
  }
  if (field === "currency" || field.endsWith("_currency") || field === "country" || field === "state"
    || ["action", "actor_role", "destination", "entity_type", "gateway", "group_by", "issue", "kind", "provider", "purchase_type", "refund_type", "source", "tax_source", "tax_type", "type"].includes(field)
    || /(?:_type|_source|_provider|_gateway|_issue)$/.test(field)) {
    return formatReportEnumValue(field, value);
  }
  const rawValue = row[field];
  const currency = reportCurrencyForField(field, row) ?? fallbackCurrency;
  if (currency && isMonetaryReportField(field) && typeof rawValue !== "object") {
    return <MoneyCell value={value} currency={currency} />;
  }
  return value;
}

function shortenReportIdentifier(value: string): string {
  return value.length > 14 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value;
}

function reportCurrencyForField(field: string, row: CommerceRecord): string | undefined {
  const currencyField = field.startsWith("base_") || field.endsWith("_base")
    ? "base_currency"
    : field.startsWith("charge_")
      ? "charge_currency"
      : field.startsWith("item_")
        ? "item_currency"
        : undefined;
  const scopedCurrency = currencyField ? row[currencyField] : undefined;
  const value = typeof scopedCurrency === "string"
    ? scopedCurrency
    : row.currency ?? row.item_currency ?? row.charge_currency ?? row.base_currency;
  return typeof value === "string" ? value : undefined;
}

function isMonetaryReportField(field: string): boolean {
  return /(?:^|_)(?:amount|subtotal|total|tax|refunded|collected|gross|net|fee|commission|deduction)(?:_|$)/i.test(field)
    && !/(?:count|rows)$/i.test(field);
}

function Pager({ page, pageSize, total, onPage, disabled }: { page: number; pageSize: number; total: number; onPage: (page: number) => void; disabled: boolean }) {
  const { t } = useTranslation("platform");
  const pages = Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, pageSize)));
  return <div className="mt-4 flex items-center justify-between gap-3 text-sm text-[#52736a]"><span>{t("commerceReports.pageLabel", { page, pages, total })}</span><div className="flex gap-2"><button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1 || disabled} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">{t("commerceReports.previous")}</button><button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages || disabled} className="rounded-full border border-[#d7e5df] px-3 py-1.5 disabled:opacity-45">{t("commerceReports.next")}</button></div></div>;
}

type ReportQuery = { isPending: boolean; isError: boolean; isFetching: boolean; error: Error | null; refetch: () => Promise<unknown> };

function QueryFeedback({ query, label }: { query: ReportQuery; label: string }) {
  const { t } = useTranslation("platform");
  if (query.isPending) return <p className="my-4 text-sm text-[#52736a]" role="status">{t("commerceReports.loading", { label })}</p>;
  if (!query.isError) return query.isFetching ? <p className="my-2 text-xs text-[#52736a]" role="status">{t("commerceReports.refreshing")}</p> : null;
  const status = query.error instanceof CommerceApiError ? query.error.status : undefined;
  const errorText = t(`commerceReports.${reportErrorKey(status)}`);
  return <div className="my-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4" role="alert"><p className="text-sm font-semibold text-[#b42318]">{t("commerceReports.loadError", { label })}</p><p className="mt-1 text-sm text-[#7f2922]">{errorText}</p><button type="button" onClick={() => void query.refetch()} disabled={query.isFetching} className="mt-3 rounded-full border border-[#e7b8b2] px-3 py-1.5 text-sm font-semibold text-[#b42318] disabled:opacity-50">{t("commerceReports.retry")}</button></div>;
}
