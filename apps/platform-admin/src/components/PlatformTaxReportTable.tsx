"use client";

import { MoneyCell } from "@ihp/ui";
import { useTranslation } from "react-i18next";
import type { TaxReportGroupBy, TaxReportRow } from "@ihp/commerce";
import { formatReportEnumValue, reportFieldLabel } from "./platform-reports";

/** Displays tax-report amounts by their backend-provided currencies without combining them. */
export default function PlatformTaxReportTable({ rows, groupBy }: { rows: readonly TaxReportRow[]; groupBy: TaxReportGroupBy }) {
  const { t } = useTranslation("platform");
  if (rows.length === 0) return <p className="rounded-xl bg-[#f9fcfa] p-5 text-sm text-[#52736a]">{t("commerceReports.emptyRows")}</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-[#edf3f0]">
      <table className="min-w-[900px] w-full text-left text-sm">
        <caption className="sr-only">{t("commerceReports.taxTitle")}</caption>
        <thead className="bg-[#f9fcfa] text-xs font-semibold text-[#52736a]">
          <tr>
            <th scope="col" className="px-3 py-3">{reportFieldLabel(groupBy)}</th>
            <th scope="col" className="px-3 py-3">{t("commerceReports.transactions")}</th>
            <th scope="col" className="px-3 py-3">{t("commerceReports.taxableAmountByCurrency")}</th>
            <th scope="col" className="px-3 py-3">{t("commerceReports.taxAmountByCurrency")}</th>
            <th scope="col" className="px-3 py-3">{t("commerceReports.taxAmountBase")}</th>
            <th scope="col" className="px-3 py-3">{t("commerceReports.reverseChargeByCurrency")}</th>
            <th scope="col" className="px-3 py-3">{t("commerceReports.exemptByCurrency")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#edf3f0]">
          {rows.map((row, index) => (
            <tr key={`${String(row[groupBy] ?? "group")}-${row.base_currency}-${index}`}>
              <td className="px-3 py-3">{formatGroupValue(groupBy, row[groupBy])}</td>
              <td className="px-3 py-3 tabular-nums">{row.transactions}</td>
              <td className="px-3 py-3"><CurrencyAmounts amounts={row.taxable_amount} /></td>
              <td className="px-3 py-3"><CurrencyAmounts amounts={row.tax_amount} /></td>
              <td className="px-3 py-3"><MoneyCell value={row.tax_amount_base} currency={row.base_currency} /></td>
              <td className="px-3 py-3"><CurrencyAmounts amounts={row.reverse_charge_taxable} /></td>
              <td className="px-3 py-3"><CurrencyAmounts amounts={row.exempt_taxable} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CurrencyAmounts({ amounts }: { amounts: Readonly<Record<string, string>> }) {
  const entries = Object.entries(amounts);
  if (entries.length === 0) return <>—</>;
  return <ul className="space-y-1">{entries.map(([currency, value]) => <li key={currency} className="whitespace-nowrap"><MoneyCell value={value} currency={currency} /></li>)}</ul>;
}

function formatGroupValue(field: string, value: unknown): string {
  if (typeof value !== "string" || !value) return "—";
  return formatReportEnumValue(field, value);
}
