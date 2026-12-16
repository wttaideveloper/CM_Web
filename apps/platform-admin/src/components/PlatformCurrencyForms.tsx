"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  changeBaseCurrency,
  createCurrency,
  createRateOverride,
  getRateProvider,
  updateRateProvider,
} from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";
import { getCurrencyMetadata, getCurrencyReferenceOptions } from "./currency-reference-options";
import { formatInverseRateHint } from "./PlatformCurrencyRatesSection";
import { buildRateProviderPayload, readRateProviderConfig } from "./platform-currency-rate-provider";
import { readRatesUnavailableError } from "./platform-currencies-live";

const card = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";

/** Base Currency Card with Impact Review confirmation. */
export function BaseCurrencyCard({ currentBase, currencyOptions }: { currentBase: string; currencyOptions: readonly SearchableSelectOption[] }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [newBase, setNewBase] = useState("");
  const mutation = useMutation({
    mutationFn: () => changeBaseCurrency({ code: newBase }, platformCommerceRequest),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-commerce", "currencies"] });
      setShowDialog(false);
      setNewBase("");
    },
  });
  const ratesUnavailable = readRatesUnavailableError(mutation.error);
  return (
    <section className={card} aria-labelledby="base-currency-card-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="base-currency-card-title" className="text-lg font-bold text-[#06201c]">{t("currencyForms.baseCurrency")}</h2>
          <p className="mt-1 text-sm text-[#52736a]">{t("currencyForms.currentBase")}: <span className="font-semibold text-[#06201c]">{currentBase || t("currencyForms.notAvailable")}</span></p>
        </div>
        <button type="button" disabled={!currentBase} onClick={() => setShowDialog(true)} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] disabled:opacity-50">{t("currencyForms.changeBaseCurrency")}</button>
      </div>
      {showDialog ? (
        <div className="mt-4 rounded-xl border border-[#f5d59c] bg-[#fffaf0] p-4">
          <p className="text-sm font-semibold text-[#8a5300]">{t("currencyForms.impactReview")}</p>
          <p className="mt-1 text-sm text-[#52736a]">{t("currencyForms.impactReviewText")}</p>
          <div className="mt-3"><SearchableSelectField value={newBase} options={currencyOptions} disabled={currencyOptions.length === 0} onChange={setNewBase} placeholder="Search currencies" /></div>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={mutation.isPending || !newBase || newBase === currentBase} onClick={() => mutation.mutate()} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{mutation.isPending ? t("currencyForms.saving") : t("currencyForms.confirmChange")}</button>
            <button type="button" onClick={() => { setShowDialog(false); setNewBase(""); }} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d]">{t("currencyForms.cancel")}</button>
          </div>
          {ratesUnavailable ? (
            <div className="mt-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#b42318]" role="alert">
              <p>{t("currencyForms.ratesUnavailable")}</p>
              <p className="mt-1"><strong>{t("currencyForms.ratesUnavailableCurrencies")}</strong> <code>{ratesUnavailable.missing.join(", ")}</code></p>
              <p className="mt-1">{t("currencyForms.ratesUnavailableExplanation")}</p>
            </div>
          ) : mutation.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("currencyForms.changeFailed")}</p> : null}
        </div>
      ) : null}
    </section>
  );
}

/** + Add Currency modal. */
export function AddCurrencyCard() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [active, setActive] = useState(true);
  const [confirmCreate, setConfirmCreate] = useState(false);
  const parsedMinAmount = minAmount.trim() ? Number(minAmount) : null;
  const parsedMaxAmount = maxAmount.trim() ? Number(maxAmount) : null;
  const validLimits = (parsedMinAmount === null || (Number.isFinite(parsedMinAmount) && parsedMinAmount >= 0))
    && (parsedMaxAmount === null || (Number.isFinite(parsedMaxAmount) && parsedMaxAmount > 0))
    && !(parsedMinAmount !== null && parsedMaxAmount !== null && parsedMinAmount > parsedMaxAmount);
  const mutation = useMutation({
    mutationFn: () => {
      const metadata = getCurrencyMetadata(code);
      if (!metadata || !name.trim()) throw new Error("Choose a valid currency and enter its name.");
      const payload: Record<string, string | boolean | number> = { code, name: name.trim(), symbol: symbol.trim() || metadata.symbol, decimals: metadata.decimals, is_active: active };
      if (minAmount.trim()) payload.min_amount = minAmount.trim();
      if (maxAmount.trim()) payload.max_amount = maxAmount.trim();
      return createCurrency(payload, platformCommerceRequest);
    },
    onSuccess: () => {
      setConfirmCreate(false);
      queryClient.invalidateQueries({ queryKey: ["platform-commerce", "currencies"] });
      setOpen(false);
      setCode(""); setName(""); setSymbol(""); setMinAmount(""); setMaxAmount(""); setActive(true);
    },
  });
  return (
    <section className={card} aria-labelledby="add-currency-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <h2 id="add-currency-title" className="text-lg font-bold text-[#06201c]">{t("currencyForms.supportedCurrencies")}</h2>
        <button type="button" onClick={() => setOpen(true)} className="w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white sm:w-auto">+ {t("currencyForms.addCurrency")}</button>
      </div>
      {open ? (
        <div className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3 sm:p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.code")}<SearchableSelectField value={code} options={getCurrencyReferenceOptions(code)} placeholder="Search by code or name" onChange={(value) => { const metadata = getCurrencyMetadata(value); setCode(value); setName(metadata?.name ?? ""); setSymbol(metadata?.symbol ?? ""); }} /></label>
            <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.name")}<input value={name} placeholder="e.g. Romanian Leu" onChange={(e) => setName(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm" /></label>
            <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.symbol")}<input value={symbol} placeholder="e.g. RON" onChange={(e) => setSymbol(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm" /></label>
            <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.minAmount")}<input inputMode="decimal" value={minAmount} placeholder="Optional (e.g. 50.00)" onChange={(e) => setMinAmount(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm" /></label>
            <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.maxAmount")}<input inputMode="decimal" value={maxAmount} placeholder="Optional (no limit)" onChange={(e) => setMaxAmount(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm" /></label>
            <label className="flex items-center gap-2 pt-1 text-sm text-[#31594d] sm:pt-6"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> {t("currencyForms.active")}</label>
          </div>
          <p className="mt-2 text-xs text-[#52736a]">{t("currencyForms.amountLimitsHelper")}</p>
          {!validLimits ? <p className="mt-2 text-xs text-[#b42318]" role="alert">{t("currencyForms.amountLimitsInvalid")}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={mutation.isPending || !/^[A-Z]{3}$/.test(code) || !name.trim() || !validLimits} onClick={() => setConfirmCreate(true)} className="w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60 sm:w-auto">{mutation.isPending ? t("currencyForms.saving") : t("currencyForms.reviewCurrency")}</button>
            <button type="button" disabled={mutation.isPending} onClick={() => setOpen(false)} className="w-full rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d] disabled:opacity-60 sm:w-auto">{t("currencyForms.cancel")}</button>
          </div>
          {mutation.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("currencyForms.createFailed")}</p> : null}
        </div>
      ) : null}
      <ConfirmationDialog
        open={confirmCreate}
        title={t("currencyForms.addCurrencyConfirmTitle")}
        description={t("currencyForms.addCurrencyConfirmDescription", { code, name })}
        confirmLabel={t("currencyForms.confirmAddCurrency")}
        cancelLabel={t("currencyForms.cancel")}
        pending={mutation.isPending}
        error={mutation.isError ? t("currencyForms.createFailed") : null}
        onCancel={() => { setConfirmCreate(false); mutation.reset(); }}
        onConfirm={() => { if (!mutation.isPending && /^[A-Z]{3}$/.test(code) && name.trim() && validLimits) mutation.mutate(); }}
      />
    </section>
  );
}

/** Rate Provider Card. */
/** Override Rate modal. */
export function OverrideRateCard({ baseCurrency, currencyOptions }: { baseCurrency: string; currencyOptions: readonly SearchableSelectOption[] }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState("");
  const [rate, setRate] = useState("");
  const [pinned, setPinned] = useState(false);
  const [note, setNote] = useState("");
  const [confirmOverride, setConfirmOverride] = useState(false);
  const mutation = useMutation({
    mutationFn: () => createRateOverride({
      quote_currency: quote,
      rate: rate.trim(),
      pinned,
      ...(note.trim() ? { note: note.trim() } : {}),
    }, platformCommerceRequest),
    onSuccess: () => {
      setConfirmOverride(false);
      queryClient.invalidateQueries({ queryKey: ["platform-commerce", "currencies"] });
      queryClient.invalidateQueries({ queryKey: ["platform-commerce", "rates"] });
      setOpen(false);
      setQuote(""); setRate(""); setPinned(false); setNote("");
    },
  });
  const parsedRate = Number(rate);
  const valid = /^[A-Z]{3}$/.test(quote)
    && currencyOptions.some((option) => option.value === quote)
    && quote !== baseCurrency
    && Boolean(baseCurrency)
    && Number.isFinite(parsedRate)
    && parsedRate > 0;
  return (
    <section className={card} aria-labelledby="override-rate-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <h2 id="override-rate-title" className="text-lg font-bold text-[#06201c]">{t("currencyForms.manualRateOverride")}</h2>
        <button type="button" onClick={() => setOpen(true)} className="w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white sm:w-auto">{t("currencyForms.overrideRate")}</button>
      </div>
      {open ? (
        <div className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3 sm:p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.quoteCurrency")}<SearchableSelectField value={quote} options={currencyOptions} disabled={currencyOptions.length === 0} placeholder="Search quote currency" onChange={setQuote} /></label>
            <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.rate")}<input inputMode="decimal" value={rate} placeholder="e.g. 0.0120" onChange={(e) => setRate(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm" /></label>
            <label className="flex items-center gap-2 pt-1 text-sm text-[#31594d] sm:pt-6"><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> {t("currencyForms.pinRate")}</label>
            <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.reasonNote")}<input value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm" /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("currencyForms.noteOptional")}</span></label>
          </div>
          <p className="mt-2 text-xs text-[#52736a]">{t("currencyForms.rateDirection", { baseCurrency })} {valid ? formatInverseRateHint(rate, baseCurrency, quote) : ""}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={mutation.isPending || !valid} onClick={() => setConfirmOverride(true)} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{mutation.isPending ? t("currencyForms.saving") : t("currencyForms.reviewOverride")}</button>
            <button type="button" disabled={mutation.isPending} onClick={() => setOpen(false)} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d] disabled:opacity-60">{t("currencyForms.cancel")}</button>
          </div>
          {mutation.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{t("currencyForms.overrideFailed")}</p> : null}
        </div>
      ) : null}
      <ConfirmationDialog
        open={confirmOverride}
        title={t("currencyForms.overrideConfirmTitle")}
        description={t("currencyForms.overrideConfirmDescription", { baseCurrency, quote, rate, pinned: t(pinned ? "currencyForms.yes" : "currencyForms.no") })}
        confirmLabel={t("currencyForms.confirmOverride")}
        cancelLabel={t("currencyForms.cancel")}
        pending={mutation.isPending}
        error={mutation.isError ? t("currencyForms.overrideFailed") : null}
        onCancel={() => { setConfirmOverride(false); mutation.reset(); }}
        onConfirm={() => { if (!mutation.isPending && valid) mutation.mutate(); }}
      />
    </section>
  );
}

export function RateProviderCard() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [provider, setProvider] = useState("");
  const [refreshMinutes, setRefreshMinutes] = useState("");
  const [confirmSave, setConfirmSave] = useState(false);
  const config = useQuery({
    queryKey: ["platform-commerce", "currencies", "rate-provider"],
    queryFn: () => getRateProvider(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  useEffect(() => {
    if (!config.data) return;
    const values = readRateProviderConfig(config.data);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProvider(values.provider);
    setRefreshMinutes(values.refreshMinutes);
  }, [config.data]);
  const mutation = useMutation({
    mutationFn: () => updateRateProvider(buildRateProviderPayload(provider, refreshMinutes), platformCommerceRequest),
    onSuccess: () => {
      setConfirmSave(false);
      queryClient.invalidateQueries({ queryKey: ["platform-commerce", "currencies", "rate-provider"] });
    },
  });
  return (
    <section className={card} aria-labelledby="rate-provider-title">
      <h2 id="rate-provider-title" className="text-lg font-bold text-[#06201c]">{t("currencyForms.exchangeRateProvider")}</h2>
      {config.isPending ? <p role="status" className="mt-2 text-sm text-[#52736a]">{t("currencyForms.loadingRateProviderSettings")}</p> : null}
      {config.isError ? <p role="alert" className="mt-2 text-sm text-[#b42318]">{t("currencyForms.rateProviderLoadFailed")}<button type="button" onClick={() => void config.refetch()} className="ml-2 underline">{t("currencyForms.retry")}</button></p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.provider")}
          <select value={provider} onChange={(e) => setProvider(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm">
            <option value="">{t("currencyForms.chooseProvider")}</option>
            <option value="frankfurter">{t("currencyForms.rateProviders.frankfurter")}</option>
            <option value="manual">{t("currencyForms.rateProviders.manual")}</option>
          </select>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.refreshFrequency")}
          <input type="number" min={5} max={1440} step={1} value={refreshMinutes} onChange={(e) => setRefreshMinutes(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm" />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("currencyForms.refreshFrequencyHelper")}</span>
        </label>
        <button type="button" disabled={mutation.isPending || (provider !== "frankfurter" && provider !== "manual") || !/^\d+$/.test(refreshMinutes) || Number(refreshMinutes) < 5 || Number(refreshMinutes) > 1440} onClick={() => setConfirmSave(true)} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{mutation.isPending ? t("currencyForms.saving") : t("currencyForms.reviewProvider")}</button>
      </div>
      <p className="mt-2 text-xs text-[#52736a]">{t(provider === "manual" ? "currencyForms.manualProviderHelper" : "currencyForms.automaticProviderHelper")}</p>
      {mutation.isError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{t("currencyForms.saveFailed")}</p> : null}
      {mutation.isSuccess ? <p className="mt-3 text-sm font-medium text-[#167550]" role="status">{t("currencyForms.saved")}</p> : null}
      <ConfirmationDialog
        open={confirmSave}
        title={t("currencyForms.providerConfirmTitle")}
        description={t("currencyForms.providerConfirmDescription", { provider: t(provider === "manual" ? "currencyForms.rateProviders.manual" : "currencyForms.rateProviders.frankfurter"), refreshMinutes })}
        confirmLabel={t("currencyForms.confirmSaveProvider")}
        cancelLabel={t("currencyForms.cancel")}
        pending={mutation.isPending}
        error={mutation.isError ? t("currencyForms.saveFailed") : null}
        onCancel={() => { setConfirmSave(false); mutation.reset(); }}
        onConfirm={() => {
          if (!mutation.isPending && (provider === "frankfurter" || provider === "manual") && /^\d+$/.test(refreshMinutes) && Number(refreshMinutes) >= 5 && Number(refreshMinutes) <= 1440) mutation.mutate();
        }}
      />
    </section>
  );
}
