"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog } from "@ihp/ui";
import {
  buildCouponEditableFields,
  couponToFormDraft,
  createEmptyCouponDraft,
  type CouponEditableFields,
  type CouponFormDraft,
  type CouponModule,
  type CouponResponse,
  type CurrencyResponse,
} from "@ihp/commerce";

interface EnterpriseCouponEditorProps {
  coupon?: CouponResponse;
  currencies: readonly CurrencyResponse[];
  currenciesLoading: boolean;
  currenciesError: boolean;
  pending: boolean;
  serverError: string | null;
  onCancel: () => void;
  onSave: (fields: CouponEditableFields) => void;
}

const MODULES: readonly CouponModule[] = ["product", "service", "event", "training"];

/** Edits a coupon belonging to the authenticated Enterprise and confirms changes before sending. */
export default function EnterpriseCouponEditor({
  coupon,
  currencies,
  currenciesLoading,
  currenciesError,
  pending,
  serverError,
  onCancel,
  onSave,
}: EnterpriseCouponEditorProps) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const [draft, setDraft] = useState<CouponFormDraft>(() => coupon ? couponToFormDraft(coupon) : createEmptyCouponDraft());
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [preparedFields, setPreparedFields] = useState<CouponEditableFields | null>(null);

  const submitForReview = () => {
    const parsed = buildCouponEditableFields(draft, { allowExpiredEnd: Boolean(coupon) });
    if (!parsed.ok) {
      setValidationError(t(`couponValidation.${parsed.error}`));
      return;
    }
    setValidationError(null);
    setPreparedFields(parsed.value);
    setConfirmOpen(true);
  };

  const updateDraft = <K extends keyof CouponFormDraft>(key: K, value: CouponFormDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const toggleModule = (module: CouponModule, checked: boolean) => {
    setDraft((current) => {
      const modules = new Set(current.modules);
      if (checked) modules.add(module);
      else modules.delete(module);
      return { ...current, modules: [...modules] };
    });
  };

  const description = t("couponConfirmDescription", {
    code: draft.code.trim().toUpperCase(),
    discountType: draft.discount_type === "fixed" ? t("couponFixed") : t("couponPercentage"),
    value: draft.value,
    currency: draft.currency || t("couponOrderCurrency"),
  });

  return (
    <>
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="enterprise-coupon-editor-title">
        <h2 id="enterprise-coupon-editor-title" className="text-lg font-bold text-[#06201c]">
          {coupon ? t("couponEditTitle") : t("couponCreateTitle")}
        </h2>
        <p className="mt-1 text-sm text-[#52736a]">{t("couponScopeOwnEnterprise")}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponCode")}
            <input value={draft.code} onChange={(event) => updateDraft("code", event.target.value.trimStart().toUpperCase())} maxLength={40} disabled={Boolean(coupon && coupon.times_redeemed > 0)} placeholder={t("couponCodePlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm uppercase placeholder:normal-case placeholder:text-[#52736a] disabled:bg-[#f4faf7]" />
            {coupon && coupon.times_redeemed > 0 ? <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponCodeLocked")}</span> : null}
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponCodeHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponName")}
            <input value={draft.name} onChange={(event) => updateDraft("name", event.target.value)} maxLength={120} placeholder={t("couponNamePlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponNameHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d] sm:col-span-2">
            {t("couponDescription")}
            <textarea value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} maxLength={2000} rows={2} placeholder={t("couponDescriptionPlaceholder")} className="mt-1 w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponDescriptionHelper")}</span>
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-semibold text-[#31594d]">{t("couponModules")}</legend>
            <p className="mt-1 text-xs text-[#52736a]">{t("couponModulesHelper")}</p>
            <label className="mt-2 inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.modules.length === 0} onChange={() => updateDraft("modules", [])} />
              {t("couponAllModules")}
            </label>
            <div className="mt-2 flex flex-wrap gap-4">
              {MODULES.map((module) => (
                <label key={module} className="inline-flex items-center gap-2 text-sm text-[#31594d]">
                  <input type="checkbox" checked={draft.modules.includes(module)} onChange={(event) => toggleModule(module, event.target.checked)} />
                  {t(`couponModule${module[0]!.toUpperCase()}${module.slice(1)}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponDiscountType")}
            <select value={draft.discount_type} onChange={(event) => updateDraft("discount_type", event.target.value as "percent" | "fixed")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
              <option value="percent">{t("couponPercentage")}</option>
              <option value="fixed">{t("couponFixed")}</option>
            </select>
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponDiscountTypeHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponDiscountValue")}
            <input value={draft.value} onChange={(event) => updateDraft("value", event.target.value)} inputMode="decimal" placeholder={draft.discount_type === "percent" ? t("couponPercentagePlaceholder") : t("couponFixedPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponDiscountValueHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponCurrency")}
            <select value={draft.currency} onChange={(event) => updateDraft("currency", event.target.value)} disabled={currenciesLoading || currenciesError} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm disabled:opacity-60">
              <option value="">{draft.discount_type === "fixed" ? t("couponSelectCurrency") : t("couponOrderCurrency")}</option>
              {currencies.filter((currency) => currency.is_active).map((currency) => <option key={currency.code} value={currency.code}>{currency.code} - {currency.name}</option>)}
            </select>
            {currenciesError ? <span role="alert" className="mt-1 block text-xs font-normal text-[#b42318]">{t("couponCurrencyLoadFailed")}</span> : null}
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponCurrencyHelper")}</span>
          </label>
          {draft.discount_type === "percent" ? (
            <label className="text-sm font-semibold text-[#31594d]">
              {t("couponMaxDiscount")}
              <input value={draft.max_discount} onChange={(event) => updateDraft("max_discount", event.target.value)} inputMode="decimal" placeholder={t("couponMaxDiscountPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
              <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponMaxDiscountHelper")}</span>
            </label>
          ) : null}
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponMinOrder")}
            <input value={draft.min_order_amount} onChange={(event) => updateDraft("min_order_amount", event.target.value)} inputMode="decimal" placeholder={t("couponMinOrderPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponMinOrderHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponStartsAt")}
            <input type="datetime-local" value={draft.starts_at} onChange={(event) => updateDraft("starts_at", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponStartsAtHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponEndsAt")}
            <input type="datetime-local" value={draft.ends_at} onChange={(event) => updateDraft("ends_at", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponExpiryHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponUsageLimit")}
            <input type="number" min={1} step={1} value={draft.usage_limit} onChange={(event) => updateDraft("usage_limit", event.target.value)} placeholder={t("couponUsageLimitPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponUsageLimitHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("couponPerCustomerLimit")}
            <input type="number" min={1} step={1} value={draft.per_customer_limit} onChange={(event) => updateDraft("per_customer_limit", event.target.value)} placeholder={t("couponUsageLimitPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("couponPerCustomerLimitHelper")}</span>
          </label>
          <div className="sm:col-span-2">
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#31594d]">
              <input type="checkbox" checked={draft.is_active} onChange={(event) => updateDraft("is_active", event.target.checked)} />
              {t("couponActive")}
            </label>
            <p className="mt-1 text-xs text-[#52736a]">{t("couponActiveHelper")}</p>
          </div>
        </div>
        {validationError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{validationError}</p> : null}
        <div className="mt-4 flex gap-2">
          <button type="button" disabled={pending || currenciesLoading} onClick={submitForReview} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {coupon ? t("couponSaveChanges") : t("couponCreate")}
          </button>
          <button type="button" disabled={pending} onClick={onCancel} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d] disabled:opacity-60">{t("cancelEdit")}</button>
        </div>
      </section>
      <ConfirmationDialog
        open={confirmOpen}
        title={coupon ? t("couponConfirmEditTitle") : t("couponConfirmTitle")}
        description={description}
        confirmLabel={coupon ? t("couponSaveChanges") : t("couponCreate")}
        cancelLabel={t("cancelEdit")}
        pending={pending}
        error={serverError}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (preparedFields && !pending) onSave(preparedFields);
        }}
      />
    </>
  );
}
