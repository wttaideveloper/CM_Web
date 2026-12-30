"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { createWiseSweep, quoteWiseSweep, type SweepCreatePayload, type WiseAccount } from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import PlatformWiseErrorNotice from "./PlatformWiseErrorNotice";

/** Performs a two-step Wise sweep using only backend-quoted decimal string values. */
export default function PlatformWiseSweepQuoteModal({
  account,
  configured,
  sweepsSupported,
  onClose,
}: {
  account: WiseAccount;
  configured: boolean;
  sweepsSupported: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [sweepAll, setSweepAll] = useState(false);
  const [quote, setQuote] = useState<Awaited<ReturnType<typeof quoteWiseSweep>> | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);
  const quoteMutation = useMutation({ mutationFn: (payload: Parameters<typeof quoteWiseSweep>[0]) => quoteWiseSweep(payload, platformCommerceRequest) });
  const submitMutation = useMutation({
    mutationFn: ({ payload, key }: { payload: SweepCreatePayload; key: string }) => createWiseSweep(payload, key, platformCommerceRequest),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "wise", "accounts"] }),
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "wise", "sweeps"] }),
      ]);
    },
  });
  const validAmount = /^\d+(?:\.\d+)?$/.test(amount.trim());
  const expired = quote !== null && Date.parse(quote.quote_expires_at) <= currentTime;
  const remainingSeconds = quote ? Math.max(0, Math.ceil((Date.parse(quote.quote_expires_at) - currentTime) / 1000)) : 0;

  useEffect(() => {
    if (!quote || expired) return;
    const timerId = window.setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => window.clearInterval(timerId);
  }, [expired, quote]);

  const requestQuote = () => {
    setQuote(null);
    idempotencyRef.current = null;
    submitMutation.reset();
    quoteMutation.reset();
    const payload = {
      source_account_id: account.account_id,
      ...(!sweepAll ? { amount: amount.trim() } : {}),
    };
    quoteMutation.mutate(payload, {
      onSuccess: (data) => {
        setCurrentTime(Date.now());
        setQuote(data);
      },
    });
  };

  const confirmSweep = () => {
    if (!quote || expired || !configured || !sweepsSupported) return;
    const payload: SweepCreatePayload = {
      source_account_id: quote.source_account_id,
      amount: quote.source_amount,
      quote_key: quote.quote_key,
    };
    const fingerprint = `${payload.source_account_id}|${payload.amount}|${payload.quote_key}`;
    if (!idempotencyRef.current || idempotencyRef.current.fingerprint !== fingerprint) {
      idempotencyRef.current = {
        fingerprint,
        key: `wise-sweep-${globalThis.crypto.randomUUID()}`,
      };
    }
    const key = idempotencyRef.current?.key;
    if (key) submitMutation.mutate({ payload, key });
  };

  const canRequestQuote = configured && sweepsSupported && account.actionable
    && (sweepAll || validAmount) && !quoteMutation.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06201c]/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="wise-sweep-dialog-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="wise-sweep-dialog-title" className="text-lg font-bold text-[#06201c]">{t("commerceWise.quote.title")}</h2>
            <p className="mt-1 text-sm text-[#52736a]">{t("commerceWise.quote.selectedAccount")}: {account.name ?? account.account_id} · {account.currency}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-sm font-semibold text-[#31594d]">{t("commerceWise.quote.cancel")}</button>
        </div>
        {!quote ? (
          <div className="mt-5 space-y-4">
            <h3 className="font-semibold text-[#06201c]">{t("commerceWise.quote.stepAmount")}</h3>
            <label className="block text-sm font-semibold text-[#31594d]">
              {t("commerceWise.quote.amount")}
              <input value={amount} onChange={(event) => setAmount(event.target.value)} disabled={sweepAll} inputMode="decimal" placeholder={t("commerceWise.quote.amountPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c] disabled:bg-[#f1f5f3]" />
            </label>
            <label className="flex items-center gap-2 text-sm text-[#31594d]">
              <input type="checkbox" checked={sweepAll} onChange={(event) => setSweepAll(event.target.checked)} />
              {t("commerceWise.quote.sweepAll")}
            </label>
            {!sweepAll && amount && !validAmount ? <p role="alert" className="text-sm text-[#9c2f24]">{t("commerceWise.quote.invalidAmount")}</p> : null}
            {!configured || !sweepsSupported ? <p className="rounded-xl bg-[#fff8e8] p-3 text-sm text-[#765b1d]">{t("commerceWise.quote.unavailable")}</p> : null}
            {quoteMutation.isError ? <PlatformWiseErrorNotice error={quoteMutation.error} onRefreshQuote={requestQuote} /> : null}
            <button type="button" disabled={!canRequestQuote} onClick={() => void requestQuote()} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45">
              {quoteMutation.isPending ? t("commerceWise.quote.quoteLoading") : t("commerceWise.quote.getQuote")}
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <h3 className="font-semibold text-[#06201c]">{t("commerceWise.quote.stepConfirm")}</h3>
            <dl className="grid gap-3 rounded-xl bg-[#f7fbf8] p-4 text-sm sm:grid-cols-2">
              <QuoteValue label={t("commerceWise.quote.sourceAmount")} value={`${quote.source_amount} ${quote.source_currency}`} />
              <QuoteValue label={t("commerceWise.quote.targetAmount")} value={`${quote.target_amount} ${quote.target_currency}`} />
              <QuoteValue label={t("commerceWise.quote.exchangeRate")} value={quote.exchange_rate} />
              <QuoteValue label={t("commerceWise.quote.feeAmount")} value={quote.fee_amount} />
              <QuoteValue label={t("commerceWise.quote.feeCurrency")} value={quote.fee_currency} />
            </dl>
            <p role={expired ? "alert" : "status"} className={`text-sm ${expired ? "text-[#9c2f24]" : "text-[#31594d]"}`}>
              {expired ? t("commerceWise.quote.quoteExpired") : t("commerceWise.quote.expiresIn", { time: formatCountdown(remainingSeconds) })}
            </p>
            {quote.warnings.length ? <div className="rounded-xl bg-[#fff8e8] p-3 text-sm text-[#765b1d]"><p className="font-semibold">{t("commerceWise.quote.warnings")}</p><ul className="mt-1 list-inside list-disc">{quote.warnings.map((warning, index) => <li key={`${warning}-${index}`}>{warning}</li>)}</ul></div> : null}
            {submitMutation.isError ? <PlatformWiseErrorNotice error={submitMutation.error} onRefreshQuote={requestQuote} /> : null}
            {submitMutation.isSuccess ? <p role="status" className="text-sm font-semibold text-[#1f6a58]">{t("commerceWise.quote.success", { status: submitMutation.data.status })}</p> : null}
            <div className="flex flex-wrap gap-2">
              {expired || quoteMutation.isError ? <button type="button" disabled={quoteMutation.isPending} onClick={requestQuote} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58]">{t("commerceWise.quote.refreshQuote")}</button> : null}
              <button type="button" disabled={expired || submitMutation.isPending || !configured || !sweepsSupported || submitMutation.isSuccess} onClick={confirmSweep} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45">
                {submitMutation.isPending ? t("commerceWise.quote.submitting") : t("commerceWise.quote.confirm")}
              </button>
              {submitMutation.isSuccess ? <button type="button" onClick={onClose} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58]">{t("commerceWise.quote.cancel")}</button> : null}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function QuoteValue({ label, value }: { label: string; value: string }) {
  return <div><dt className="font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-all font-semibold text-[#06201c]">{value}</dd></div>;
}

function formatCountdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
