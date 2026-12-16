"use client";

import { useMutation } from "@tanstack/react-query";
import {
  downloadInvoicePdf,
  type CommerceJsonValue,
  type PaymentResponse,
} from "@ihp/commerce";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { MoneyCell, ShortId, StatusPill } from "@ihp/ui";

const DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function formatDateTime(value: string): string {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? value : DATE_FORMATTER.format(new Date(parsed));
}

export function formatLabel(value: string | null | undefined): string {
  if (!value?.trim()) return "—";
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function DetailField({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm text-[#31594d]">{value || "—"}</dd></div>;
}

/** Displays an abbreviated, copyable identifier inside a payment detail list. */
export function DetailReferenceField({ label, value }: { label: string; value: string | null | undefined }) {
  return <div className="min-w-0 rounded-xl border border-[#edf3f0] bg-white p-3"><dt className="text-xs font-bold uppercase tracking-wide text-[#52736a]">{label}</dt><dd className="mt-1 min-w-0"><ShortId value={value} /></dd></div>;
}

export function TaxBreakdown({ payment }: { payment: PaymentResponse }) {
  return payment.tax_breakdown.length === 0 ? null : (
    <section aria-labelledby="payment-tax-title">
      <h3 id="payment-tax-title" className="text-sm font-bold uppercase tracking-wide text-[#52736a]">Tax breakdown</h3>
      <div className="mt-2 overflow-x-auto rounded-xl border border-[#edf3f0] bg-white">
        <table className="min-w-[620px] w-full text-left text-sm">
          <caption className="sr-only">Tax breakdown for payment {payment.id}</caption>
          <thead className="border-b border-[#edf3f0] text-xs uppercase text-[#52736a]">
            <tr><th className="px-3 py-2">Type</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Rate</th><th className="px-3 py-2">Taxable amount</th><th className="px-3 py-2">Tax amount</th></tr>
          </thead>
          <tbody>
            {payment.tax_breakdown.map((line, index) => (
              <tr key={`${line.tax_type}-${line.name}-${index}`} className="border-b border-[#edf3f0]">
                <td className="px-3 py-2">{line.tax_type}</td>
                <td className="px-3 py-2">{line.name}</td>
                <td className="px-3 py-2">{line.rate}</td>
                <td className="px-3 py-2"><MoneyCell value={line.taxable_amount} currency={payment.item_currency} /></td>
                <td className="px-3 py-2"><MoneyCell value={line.tax_amount} currency={payment.item_currency} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function PaymentLines({ payment }: { payment: PaymentResponse }) {
  return payment.lines.length === 0 ? null : (
    <section aria-labelledby="payment-lines-title">
      <h3 id="payment-lines-title" className="text-sm font-bold uppercase tracking-wide text-[#52736a]">Payment lines</h3>
      <div className="mt-2 overflow-x-auto rounded-xl border border-[#edf3f0] bg-white">
        <table className="min-w-[620px] w-full text-left text-sm">
          <caption className="sr-only">Payment lines for payment {payment.id}</caption>
          <thead className="border-b border-[#edf3f0] text-xs uppercase text-[#52736a]">
            <tr><th className="px-3 py-2">Description</th><th className="px-3 py-2">Category</th><th className="px-3 py-2">Qty</th><th className="px-3 py-2">Unit price</th><th className="px-3 py-2">Net</th><th className="px-3 py-2">Tax</th><th className="px-3 py-2">Gross</th></tr>
          </thead>
          <tbody>
            {payment.lines.map((line, index) => (
              <tr key={`${line.description}-${index}`} className="border-b border-[#edf3f0]">
                <td className="px-3 py-2">{line.description}</td>
                <td className="px-3 py-2">{formatLabel(line.category)}</td>
                <td className="px-3 py-2">{line.quantity}</td>
                <td className="px-3 py-2"><MoneyCell value={line.unit_amount} currency={payment.item_currency} /></td>
                <td className="px-3 py-2"><MoneyCell value={line.net_amount} currency={payment.item_currency} /></td>
                <td className="px-3 py-2"><MoneyCell value={line.tax_amount} currency={payment.item_currency} /></td>
                <td className="px-3 py-2"><MoneyCell value={line.gross_amount} currency={payment.item_currency} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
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

function formatGatewayEvent(value: string): string {
  if (!value || value === "—") return "—";
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatGatewayStatus(value: string): string {
  if (!value || value === "—") return "—";
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function GatewayHistory({ value }: { value: CommerceJsonValue }) {
  const rows = historyRecords(value);
  const isEmpty = value === null || (Array.isArray(value) && value.length === 0) || (typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0);
  return (
    <section aria-labelledby="gateway-history-title">
      <h3 id="gateway-history-title" className="text-sm font-bold uppercase tracking-wide text-[#52736a]">Gateway transaction history</h3>
      {isEmpty ? (
        <p className="mt-2 text-sm text-[#52736a]">No gateway transactions were returned.</p>
      ) : rows && rows.length > 0 ? (
        <div className="mt-2 overflow-x-auto rounded-xl border border-[#edf3f0] bg-white">
          <table className="min-w-[560px] w-full text-left text-xs">
            <thead className="border-b border-[#edf3f0] bg-[#fbfdfc] uppercase text-[#52736a]">
              <tr>
                <th className="px-3 py-2">Event</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Gateway</th>
                <th className="px-3 py-2">Reference</th>
                <th className="px-3 py-2">Amount</th>
                <th className="px-3 py-2">Timestamp</th>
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
                    <td className="whitespace-nowrap px-3 py-2"><MoneyCell value={amount || null} currency={currency || null} /></td>
                    <td className="whitespace-nowrap px-3 py-2">{rawTime ? formatDateTime(rawTime) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : value && typeof value === "object" && !Array.isArray(value) ? (
        <dl className="mt-2 grid gap-2 rounded-xl border border-[#edf3f0] bg-white p-3 text-xs sm:grid-cols-2">
          {Object.entries(value).map(([key, entry]) => (
            <div key={key} className="min-w-0">
              <dt className="font-semibold text-[#52736a]">{key.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}</dt>
              <dd className="mt-0.5 break-words text-[#06201c]">{entry === null || entry === undefined ? "—" : typeof entry === "boolean" ? (entry ? "Yes" : "No") : typeof entry === "object" ? "Structured record" : String(entry)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-2 text-sm text-[#52736a]">Additional gateway details are unavailable in table format.</p>
      )}
    </section>
  );
}

export function DownloadInvoiceButton({ invoiceId }: { invoiceId: string }) {
  const mutation = useMutation({
    mutationFn: async () => {
      const blob = await downloadInvoicePdf(invoiceId, platformCommerceRequest);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${invoiceId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    },
  });
  return (
    <>
    <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate()} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-60">
      {mutation.isPending ? "Downloading..." : "Download Invoice"}
    </button>
    {mutation.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{mutation.error instanceof Error ? mutation.error.message : "Invoice download failed."}</p> : null}
    </>
  );
}