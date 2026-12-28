"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { type CurrencyListResponse, type CurrencyResponse, updateCurrency } from "@ihp/commerce";
import { ConfirmationDialog, StatusPill } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import SearchableSelectField from "./SearchableSelectField";
import { currencySectionHeadingIds } from "./platform-currencies";
import { readCurrencyDeactivationError } from "./platform-currencies-live";

/** Lists all currencies with searchable filtering and working availability controls. */
export default function PlatformCurrencyCatalogSection({
  allCurrencies,
  supportedCurrencies,
  baseCurrency,
}: {
  allCurrencies: UseQueryResult<CurrencyListResponse>;
  supportedCurrencies: UseQueryResult<CurrencyListResponse>;
  baseCurrency: string;
}) {
  const { t } = useTranslation("platform");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [currencyCode, setCurrencyCode] = useState("");
  const [currencyToToggle, setCurrencyToToggle] = useState<CurrencyResponse | null>(null);
  const queryClient = useQueryClient();
  const activeCodes = useMemo(() => new Set((supportedCurrencies.data?.items ?? []).map((currency) => currency.code)), [supportedCurrencies.data]);
  const currencyOptions = useMemo(() => [
    { value: "", label: t("currencyCatalog.allCurrencies") },
    ...(allCurrencies.data?.items ?? []).map((currency) => ({
      value: currency.code,
      label: `${currency.code} — ${currency.name}`,
      keywords: [currency.name],
    })),
  ], [allCurrencies.data, t]);
  const rows = useMemo(() => (allCurrencies.data?.items ?? []).filter((currency) =>
    `${currency.code} ${currency.name}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
    && (!currencyCode || currency.code === currencyCode)
    && (status === "all" || (status === "active" ? currency.is_active : !currency.is_active)),
  ), [allCurrencies.data, currencyCode, search, status]);
  const mutation = useMutation({
    mutationFn: ({ code, isActive }: { code: string; isActive: boolean }) =>
      updateCurrency(code, { is_active: isActive }, platformCommerceRequest),
    onSuccess: async () => {
      setCurrencyToToggle(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "currencies", "all"] }),
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "currencies", "supported"] }),
      ]);
    },
  });
  const deactivationError = readCurrencyDeactivationError(mutation.error);

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6" aria-labelledby={currencySectionHeadingIds.supported}>
      <header>
        <h2 id={currencySectionHeadingIds.supported} className="text-lg font-bold text-[#06201c]">Supported Currencies</h2>
        <p className="mt-1 text-sm text-[#52736a]">Search the catalog, filter by status, and enable or disable customer payment options.</p>
      </header>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <label className="text-sm font-semibold text-[#31594d]">Search currencies
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Code or name" className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal" />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">Status
          <SearchableSelectField value={status} options={[{ value: "all", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} placeholder="Search status" onChange={setStatus} />
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("currencyCatalog.currency")}
          <SearchableSelectField
            value={currencyCode}
            options={currencyOptions}
            placeholder={t("currencyCatalog.searchCurrency")}
            disabled={allCurrencies.isPending || allCurrencies.isError}
            onChange={setCurrencyCode}
          />
        </label>
      </div>
      {allCurrencies.isError ? <QueryError message={t("currencyCatalog.catalogLoadFailed")} retry={() => void allCurrencies.refetch()} /> : null}
      {supportedCurrencies.isError ? <QueryError message={t("currencyCatalog.availabilityLoadFailed")} retry={() => void supportedCurrencies.refetch()} /> : null}
      {allCurrencies.isPending ? <p role="status" className="mt-4 text-sm text-[#52736a]">Loading currencies...</p> : null}
      {allCurrencies.data ? (
        <div className="mt-5 overflow-x-auto rounded-xl border border-[#edf3f0]">
          <table className="min-w-[960px] w-full text-left text-sm">
            <caption className="sr-only">Platform currency catalog</caption>
            <thead className="bg-[#f9fcfa] text-xs font-bold uppercase text-[#52736a]"><tr>{["Code", "Currency name", "Decimals", "Minimum amount", "Maximum amount", "Status", "Customer availability", "Actions"].map((label) => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr></thead>
            <tbody>{rows.length ? rows.map((currency) => (
              <CurrencyRow
                key={currency.code}
                currency={currency}
                isSupported={supportedCurrencies.data ? activeCodes.has(currency.code) : null}
                isBase={currency.is_base || currency.code === baseCurrency}
                isPending={mutation.isPending}
                onToggle={() => setCurrencyToToggle(currency)}
              />
            )) : <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-[#52736a]">No currencies match these filters.</td></tr>}</tbody>
          </table>
        </div>
      ) : null}
      {deactivationError?.kind === "unsettled_balance" ? (
        <p role="alert" className="mt-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#b42318]">
          {t("currencyCatalog.unsettledBalance409", {
            currency: deactivationError.currency ?? currencyToToggle?.code ?? "",
            unpaidPayments: deactivationError.unpaidPayments,
            openSettlements: deactivationError.openSettlements,
          })}
        </p>
      ) : deactivationError?.kind === "base_currency" ? (
        <p role="alert" className="mt-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#b42318]">
          {t("currencyCatalog.baseCurrency409")}
        </p>
      ) : mutation.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{t("currencyCatalog.updateFailed")}</p> : null}
      <ConfirmationDialog
        open={currencyToToggle !== null}
        title={t(currencyToToggle?.is_active ? "currencyCatalog.confirmDisableTitle" : "currencyCatalog.confirmEnableTitle")}
        description={currencyToToggle
          ? t("currencyCatalog.confirmToggleDescription", {
              action: t(currencyToToggle.is_active ? "currencyCatalog.disable" : "currencyCatalog.enable"),
              code: currencyToToggle.code,
              name: currencyToToggle.name,
            })
          : ""}
        confirmLabel={t(currencyToToggle?.is_active ? "currencyCatalog.disable" : "currencyCatalog.enable")}
        cancelLabel={t("currencyCatalog.cancel")}
        destructive={currencyToToggle?.is_active === true}
        pending={mutation.isPending}
        error={deactivationError?.kind === "unsettled_balance"
          ? t("currencyCatalog.unsettledBalance409", {
              currency: deactivationError.currency ?? currencyToToggle?.code ?? "",
              unpaidPayments: deactivationError.unpaidPayments,
              openSettlements: deactivationError.openSettlements,
            })
          : deactivationError?.kind === "base_currency"
            ? t("currencyCatalog.baseCurrency409")
            : mutation.isError ? t("currencyCatalog.updateFailed") : null}
        onCancel={() => { setCurrencyToToggle(null); mutation.reset(); }}
        onConfirm={() => {
          if (currencyToToggle && !currencyToToggle.is_base && currencyToToggle.code !== baseCurrency && !mutation.isPending) {
            mutation.mutate({ code: currencyToToggle.code, isActive: !currencyToToggle.is_active });
          }
        }}
      />
    </section>
  );
}

function CurrencyRow({ currency, isSupported, isBase, isPending, onToggle }: { currency: CurrencyResponse; isSupported: boolean | null; isBase: boolean; isPending: boolean; onToggle: () => void }) {
  const { t } = useTranslation("platform");
  return (
    <tr className="border-t border-[#edf3f0]">
      <td className="whitespace-nowrap px-4 py-3 font-bold">{currency.code}</td>
      <td className="px-4 py-3">{currency.name}</td>
      <td className="px-4 py-3">{currency.decimals}</td>
      <td className="px-4 py-3">{currency.min_amount ?? t("currencyCatalog.notSet")}</td>
      <td className="px-4 py-3">{currency.max_amount ?? t("currencyCatalog.notSet")}</td>
      <td className="px-4 py-3"><StatusPill status={currency.is_active ? "active" : "inactive"} label={currency.is_active ? "Active" : "Inactive"} /></td>
      <td className="px-4 py-3">{isSupported === null ? t("currencyCatalog.availabilityUnknown") : isSupported ? "Available to customers" : "Not currently available"}</td>
      <td className="whitespace-nowrap px-4 py-3">{isBase
        ? <span className="text-xs font-semibold text-[#52736a]">{t("currencyCatalog.baseCurrency")}</span>
        : <button type="button" disabled={isPending} onClick={onToggle} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-50">{isPending ? "Saving..." : currency.is_active ? "Disable" : "Enable"}</button>}</td>
    </tr>
  );
}

function QueryError({ message, retry }: { message: string; retry: () => void }) {
  const { t } = useTranslation("platform");
  return <div role="alert" className="mt-4 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4"><p className="text-sm font-semibold text-[#b42318]">{message}</p><button type="button" onClick={retry} className="mt-2 text-sm font-semibold text-[#b42318] underline">{t("currencyForms.retry")}</button></div>;
}
