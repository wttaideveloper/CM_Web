"use client";

import { type FormEvent, useId } from "react";
import { useTranslation } from "react-i18next";

import { isEnterpriseSettlementGateway, type SettlementConfigFormState } from "@/lib/enterprise-settlements";
import type { SettlementSchedule } from "@ihp/commerce";
import EnterpriseSearchableSelectField, { type EnterpriseSelectOption } from "./EnterpriseSearchableSelectField";

export default function EnterpriseSettlementConfigForm({
  form,
  setForm,
  validationError,
  apiErrorMessage,
  isSaving,
  currencyOptions,
  gatewayOptions,
  canSelectGateway,
  gatewayPolicyLoading,
  gatewayPolicyError,
  currencyIsActive,
  currenciesLoading,
  currenciesError,
  onRetryCurrencies,
  onSubmit,
  onCancel,
}: {
  form: SettlementConfigFormState;
  setForm: (updater: (cur: SettlementConfigFormState | null) => SettlementConfigFormState | null) => void;
  validationError: string | null;
  apiErrorMessage: string | null;
  isSaving: boolean;
  currencyOptions: readonly EnterpriseSelectOption[];
  gatewayOptions: readonly EnterpriseSelectOption[];
  canSelectGateway: boolean;
  gatewayPolicyLoading: boolean;
  gatewayPolicyError: boolean;
  currencyIsActive: boolean;
  currenciesLoading: boolean;
  currenciesError: string | null;
  onRetryCurrencies: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const currencyHelpId = useId();
  const gatewayHelpId = useId();
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4">
      {validationError || apiErrorMessage ? (
        <p role="alert" className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-4 py-2.5 text-sm text-[#8f3b2f]">
          {validationError ?? apiErrorMessage}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-semibold text-[#31594d]">
          {t("schedule")}
          <select
            value={form.schedule}
            onChange={(e) => setForm((cur) => cur ? { ...cur, schedule: e.target.value as SettlementSchedule } : cur)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] bg-white px-3 font-normal"
          >
            <option value="daily">{t("scheduleDaily")}</option>
            <option value="weekly">{t("scheduleWeekly")}</option>
            <option value="monthly">{t("scheduleMonthly")}</option>
          </select>
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("settlementScheduleHelper")}</span>
        </label>
        {form.schedule === "weekly" ? (
          <label className="text-sm font-semibold text-[#31594d]">
            {t("weekday")} (0–6)
            <input
              type="number"
              min={0}
              max={6}
              placeholder={t("weekdayPlaceholder")}
              value={form.weekday}
              onChange={(e) => setForm((cur) => cur ? { ...cur, weekday: e.target.value } : cur)}
              className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal"
            />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("settlementWeekdayHelper")}</span>
          </label>
        ) : null}
        {form.schedule === "monthly" ? (
          <label className="text-sm font-semibold text-[#31594d]">
            {t("monthDay")} (1–28)
            <input
              type="number"
              min={1}
              max={28}
              placeholder={t("monthDayPlaceholder")}
              value={form.monthDay}
              onChange={(e) => setForm((cur) => cur ? { ...cur, monthDay: e.target.value } : cur)}
              className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal"
            />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("settlementMonthDayHelper")}</span>
          </label>
        ) : null}
        <label className="text-sm font-semibold text-[#31594d]">
          {t("currency")}
          <EnterpriseSearchableSelectField
            value={form.currency}
            options={currencyOptions}
            placeholder={t("settlementCurrencyPlaceholder")}
            onChange={(currency) => setForm((cur) => cur ? { ...cur, currency } : cur)}
            descriptionId={currencyHelpId}
          />
          <span id={currencyHelpId} className="mt-1 block text-xs font-normal text-[#52736a]">{t("settlementCurrencyHelper")}</span>
          {!currencyIsActive && !currenciesLoading && !currenciesError ? <span className="mt-1 block text-xs font-normal text-[#b42318]" role="alert">{t("settlementCurrencyMustBeActive")}</span> : null}
        </label>
        {canSelectGateway ? (
          <label className="text-sm font-semibold text-[#31594d]">
            {t("enterpriseGatewaySelection")}
            <EnterpriseSearchableSelectField
              value={form.paymentGateway}
              options={gatewayOptions}
              placeholder={t("gatewaySelectionPlaceholder")}
              onChange={(gateway) => setForm((cur) => {
                if (!cur) return cur;
                const paymentGateway = gateway === ""
                  ? ""
                  : isEnterpriseSettlementGateway(gateway) ? gateway : cur.paymentGateway;
                return { ...cur, paymentGateway };
              })}
              descriptionId={gatewayHelpId}
            />
            <span id={gatewayHelpId} className="mt-1 block text-xs font-normal text-[#52736a]">{t("gatewaySelectionHelper")}</span>
          </label>
        ) : (
          <p role="status" className="self-center text-xs text-[#52736a]">
            {gatewayPolicyLoading
              ? t("gatewayPolicyLoading")
              : gatewayPolicyError
                ? t("gatewayPolicyUnavailable")
                : t("gatewaySelectionLocked")}
          </p>
        )}
        {currenciesError ? <p className="text-sm text-[#b42318]" role="alert">{currenciesError} <button type="button" onClick={onRetryCurrencies} className="font-semibold underline">{t("retry")}</button></p> : null}
        <label className="text-sm font-semibold text-[#31594d]">
          {t("minimumPayout")}
          <input
            value={form.minPayout}
            placeholder={t("minimumPayoutPlaceholder")}
            onChange={(e) => setForm((cur) => cur ? { ...cur, minPayout: e.target.value } : cur)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal"
          />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("minimumPayoutHelper")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("bankName")}
          <input
            value={form.bankName}
            placeholder={t("bankNamePlaceholder")}
            onChange={(e) => setForm((cur) => cur ? { ...cur, bankName: e.target.value } : cur)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal"
          />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("bankNameHelper")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("accountHolder")}
          <input
            value={form.holder}
            placeholder={t("accountHolderPlaceholder")}
            onChange={(e) => setForm((cur) => cur ? { ...cur, holder: e.target.value } : cur)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal"
          />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("accountHolderHelper")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("accountLast4")}
          <input
            value={form.accountLast4}
            placeholder={t("accountLast4Placeholder")}
            maxLength={4}
            inputMode="numeric"
            onChange={(e) => setForm((cur) => cur ? { ...cur, accountLast4: e.target.value.replace(/\D/g, "").slice(0, 4) } : cur)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal"
          />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("accountLast4Hint")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("ifscCode")}
          <input
            value={form.ifsc}
            placeholder={t("ifscCodePlaceholder")}
            onChange={(e) => setForm((cur) => cur ? { ...cur, ifsc: e.target.value.toUpperCase() } : cur)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal uppercase"
          />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("ifscCodeHelper")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("routingNumber")}
          <input
            value={form.routing}
            placeholder={t("routingNumberPlaceholder")}
            onChange={(e) => setForm((cur) => cur ? { ...cur, routing: e.target.value } : cur)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal"
          />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("routingNumberHelper")}</span>
        </label>
        <label className="text-sm font-semibold text-[#31594d]">
          {t("swiftCode")}
          <input
            value={form.swift}
            placeholder={t("swiftCodePlaceholder")}
            onChange={(e) => setForm((cur) => cur ? { ...cur, swift: e.target.value.toUpperCase() } : cur)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal uppercase"
          />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("swiftCodeHelper")}</span>
        </label>
      </div>
      <p className="text-xs text-[#52736a]">{t("platformManagedNotice")}</p>
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isSaving || currenciesLoading || Boolean(currenciesError) || !currencyIsActive}
          className="rounded-full bg-[#1f6a58] px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
        >
          {isSaving ? t("savingSettlementConfig") : t("saveSettlementConfig")}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d]"
        >
          {t("cancelEdit")}
        </button>
      </div>
    </form>
  );
}