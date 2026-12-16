"use client";

import { useMemo } from "react";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";
import { getCurrencyReferenceOptions } from "./currency-reference-options";
import { getTransactionStatusLabel, transactionStatuses, type TransactionFilterValues } from "./platform-transactions";

export const PAGE_SIZE = 25;

const DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function shortUuid(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > 14 ? `${trimmed.slice(0, 8)}…${trimmed.slice(-4)}` : trimmed;
}

export function formatDateTime(value: string): string {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? value : DATE_FORMATTER.format(new Date(parsed));
}

export function formatPurchaseType(value: string): string {
  if (!value.trim() || value === "Not supplied") return value;
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const normalized = status.toLowerCase();
  const tone = normalized === "succeeded" || normalized === "paid"
    ? "bg-[#e8f6ee] text-[#167550]"
    : normalized === "failed" || normalized === "cancelled" || normalized === "expired"
      ? "bg-[#fff1f0] text-[#b42318]"
      : normalized === "processing" || normalized === "requires_action" || normalized === "review"
        ? "bg-[#fff8eb] text-[#9a5b00]"
        : "bg-[#f1f5f3] text-[#31594d]";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>
      {label}
    </span>
  );
}

/** Filter bar for Super Admin Transactions (Enterprise, Currency, Status, Purchase type, Date range). */
export function FilterBar({
  filters,
  onChange,
  onReset,
}: {
  filters: TransactionFilterValues;
  onChange: (key: keyof TransactionFilterValues, value: string) => void;
  onReset: () => void;
}) {
  const tenantsQuery = usePlatformEnterpriseTenants();
  const enterpriseOptions = useMemo<SearchableSelectOption[]>(() => [
    { value: "", label: "All enterprises" },
    ...(tenantsQuery.data?.items ?? []).map((tenant) => ({
      value: tenant.id,
      label: tenant.name,
      keywords: [tenant.id],
    })),
  ], [tenantsQuery.data]);
  const currencyOptions = useMemo(() => [
    { value: "", label: "All currencies" },
    ...getCurrencyReferenceOptions(filters.currency),
  ], [filters.currency]);
  const statusOptions = [
    { value: "all", label: "All statuses" },
    ...(!transactionStatuses.includes(filters.status as typeof transactionStatuses[number]) && filters.status !== "all"
      ? [{ value: filters.status, label: getTransactionStatusLabel(filters.status) }]
      : []),
    ...transactionStatuses.map((status) => ({ value: status, label: getTransactionStatusLabel(status) })),
  ];
  const purchaseTypeOptions = [
    { value: "", label: "All types" },
    { value: "cart_order", label: "Product Order" },
    { value: "service_order", label: "Service Booking" },
    { value: "event_order", label: "Event Registration" },
    { value: "training_order", label: "Training Enrollment" },
    { value: "custom", label: "Custom" },
  ];
  const reconciliationOptions = [
    { value: "", label: "All payments" },
    { value: "true", label: "Needs reconciliation" },
    { value: "false", label: "Does not need reconciliation" },
  ];
  const hasFilters = Boolean(
    filters.enterprise || filters.currency || (filters.status && filters.status !== "all") || filters.needsReconciliation || filters.from || filters.to || filters.purchaseType,
  );
  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="transaction-filters-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="transaction-filters-title" className="text-base font-bold text-[#06201c]">Filter transactions</h2>
          <p className="mt-1 text-sm text-[#52736a]">Filter by enterprise, currency, payment status, or date range.</p>
        </div>
        <button
          type="button"
          disabled={!hasFilters}
          onClick={onReset}
          className="w-full rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
        >
          Reset filters
        </button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        <label className="text-sm font-semibold text-[#31594d]">Enterprise
          <SearchableSelectField value={filters.enterprise} options={enterpriseOptions} placeholder="Search enterprises" onChange={(value) => onChange("enterprise", value)} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">Currency
          <SearchableSelectField value={filters.currency} options={currencyOptions} placeholder="Search currencies" onChange={(value) => onChange("currency", value)} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">Status
          <SearchableSelectField value={filters.status} options={statusOptions} placeholder="Search payment statuses" onChange={(value) => onChange("status", value)} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">Reconciliation
          <SearchableSelectField value={filters.needsReconciliation} options={reconciliationOptions} placeholder="Filter reconciliation" onChange={(value) => onChange("needsReconciliation", value)} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">Purchase type
          <SearchableSelectField value={filters.purchaseType} options={purchaseTypeOptions} placeholder="Search purchase types" onChange={(value) => onChange("purchaseType", value)} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          From
          <input type="date" value={filters.from} onChange={(e) => onChange("from", e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          To
          <input type="date" value={filters.to} onChange={(e) => onChange("to", e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c]" />
        </label>
      </div>
    </section>
  );
}

export function LoadingState() {
  return (
    <section className="space-y-2 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-live="polite" role="status">
      <span className="sr-only">Loading transactions...</span>
      {[0, 1, 2, 3].map((row) => <div key={row} className="h-12 animate-pulse rounded-lg bg-[#f4faf7]" />)}
    </section>
  );
}

export function ErrorState({ error, onRetry, isRetrying }: { error: unknown; onRetry: () => void; isRetrying: boolean }) {
  const message = error instanceof Error ? error.message : "Unable to load the backend response.";
  return (
    <section className="rounded-2xl border border-[#f3d5d1] bg-[#fff7f6] p-6 shadow-sm" role="alert">
      <p className="text-sm font-semibold text-[#b42318]">Transactions could not be loaded: {message}</p>
      <button type="button" onClick={onRetry} disabled={isRetrying} className="mt-3 rounded-full border border-[#e7b8b2] px-3 py-1.5 text-xs font-semibold text-[#b42318] disabled:cursor-not-allowed disabled:opacity-60">
        {isRetrying ? "Retrying..." : "Retry"}
      </button>
    </section>
  );
}

export function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}
