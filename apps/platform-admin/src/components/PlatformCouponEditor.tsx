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
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";

interface PlatformCouponEditorProps {
  coupon?: CouponResponse;
  enterpriseOptions: readonly SearchableSelectOption[];
  enterprisesLoading: boolean;
  enterprisesError: boolean;
  currencies: readonly CurrencyResponse[];
  currenciesLoading: boolean;
  currenciesError: boolean;
  pending: boolean;
  serverError: string | null;
  onCancel: () => void;
  onSave: (fields: CouponEditableFields, scope?: "platform" | "enterprise", tenantId?: string) => void;
}

const MODULES: readonly CouponModule[] = ["product", "service", "event", "training"];

/** Edits a coupon and confirms the exact scope and discount before sending it. */
export default function PlatformCouponEditor({
  coupon,
  enterpriseOptions,
  enterprisesLoading,
  enterprisesError,
  currencies,
  currenciesLoading,
  currenciesError,
  pending,
  serverError,
  onCancel,
  onSave,
}: PlatformCouponEditorProps) {
  const { t } = useTranslation("platform");
  const [draft, setDraft] = useState<CouponFormDraft>(() => coupon ? couponToFormDraft(coupon) : createEmptyCouponDraft());
  const [scope, setScope] = useState<"platform" | "enterprise">(coupon?.scope ?? "platform");
  const [tenantId, setTenantId] = useState(coupon?.tenant_id ?? "");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [preparedFields, setPreparedFields] = useState<CouponEditableFields | null>(null);

  const submitForReview = () => {
    const parsed = buildCouponEditableFields(draft, { allowExpiredEnd: Boolean(coupon) });
    if (!parsed.ok) {
      setValidationError(t(`coupons.validation.${parsed.error}`));
      return;
    }
    if (!coupon && scope === "enterprise" && !tenantId) {
      setValidationError(t("coupons.enterpriseRequired"));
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

  const description = t("coupons.confirmDescription", {
    code: draft.code.trim().toUpperCase(),
    discountType: draft.discount_type === "fixed" ? t("coupons.fixed") : t("coupons.percentage"),
    value: draft.value,
    currency: draft.currency || t("coupons.orderCurrency"),
    scope: coupon
      ? coupon.scope === "platform" ? t("coupons.global") : t("coupons.specificEnterprise")
      : scope === "platform"
        ? t("coupons.global")
        : enterpriseOptions.find((option) => option.value === tenantId)?.label ?? t("coupons.specificEnterprise"),
  });

  return (
    <>
      <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="coupon-editor-title">
        <h2 id="coupon-editor-title" className="text-lg font-bold text-[#06201c]">
          {coupon ? t("coupons.editCoupon") : t("coupons.createCoupon")}
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {!coupon ? (
            <label className="text-sm font-semibold text-[#31594d]">
              {t("coupons.scope")}
              <select value={scope} onChange={(event) => setScope(event.target.value as "platform" | "enterprise")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
                <option value="platform">{t("coupons.global")}</option>
                <option value="enterprise">{t("coupons.specificEnterprise")}</option>
              </select>
            </label>
          ) : (
            <p className="text-sm text-[#52736a]">{t("coupons.scopeLocked")}: <strong>{coupon.scope === "platform" ? t("coupons.global") : t("coupons.specificEnterprise")}</strong></p>
          )}
          {!coupon && scope === "enterprise" ? (
            <div className="text-sm font-semibold text-[#31594d]">
              <span>{t("coupons.enterprise")}</span>
              <SearchableSelectField value={tenantId} options={enterpriseOptions.filter((option) => option.value)} placeholder={t("coupons.searchEnterprise")} onChange={setTenantId} disabled={enterprisesLoading || enterprisesError} />
              {enterprisesLoading ? <span role="status" className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.enterprisesLoading")}</span> : null}
              {enterprisesError ? <span role="alert" className="mt-1 block text-xs font-normal text-[#b42318]">{t("coupons.enterprisesLoadFailed")}</span> : null}
            </div>
          ) : null}
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.code")}
            <input value={draft.code} onChange={(event) => updateDraft("code", event.target.value.trimStart().toUpperCase())} maxLength={40} disabled={Boolean(coupon && coupon.times_redeemed > 0)} placeholder={t("coupons.codePlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm uppercase placeholder:normal-case placeholder:text-[#52736a] disabled:bg-[#f4faf7]" />
            {coupon && coupon.times_redeemed > 0 ? <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.codeLocked")}</span> : null}
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.codeHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.name")}
            <input value={draft.name} onChange={(event) => updateDraft("name", event.target.value)} maxLength={120} placeholder={t("coupons.namePlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.nameHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d] sm:col-span-2">
            {t("coupons.descriptionField")}
            <textarea value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} maxLength={2000} rows={2} placeholder={t("coupons.descriptionPlaceholder")} className="mt-1 w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.descriptionHelper")}</span>
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-semibold text-[#31594d]">{t("coupons.modules")}</legend>
            <p className="mt-1 text-xs text-[#52736a]">{t("coupons.modulesHelper")}</p>
            <label className="mt-2 inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.modules.length === 0} onChange={() => updateDraft("modules", [])} />
              {t("coupons.allModules")}
            </label>
            <div className="mt-2 flex flex-wrap gap-4">
              {MODULES.map((module) => (
                <label key={module} className="inline-flex items-center gap-2 text-sm text-[#31594d]">
                  <input type="checkbox" checked={draft.modules.includes(module)} onChange={(event) => toggleModule(module, event.target.checked)} />
                  {t(`coupons.module.${module}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.discountType")}
            <select value={draft.discount_type} onChange={(event) => updateDraft("discount_type", event.target.value as "percent" | "fixed")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm">
              <option value="percent">{t("coupons.percentage")}</option>
              <option value="fixed">{t("coupons.fixed")}</option>
            </select>
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.discountTypeHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.discountValue")}
            <input value={draft.value} onChange={(event) => updateDraft("value", event.target.value)} inputMode="decimal" placeholder={draft.discount_type === "percent" ? t("coupons.percentagePlaceholder") : t("coupons.fixedPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.discountValueHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.currency")}
            <select value={draft.currency} onChange={(event) => updateDraft("currency", event.target.value)} disabled={currenciesLoading || currenciesError} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm disabled:opacity-60">
              <option value="">{draft.discount_type === "fixed" ? t("coupons.selectCurrency") : t("coupons.orderCurrency")}</option>
              {currencies.filter((currency) => currency.is_active).map((currency) => <option key={currency.code} value={currency.code}>{currency.code} - {currency.name}</option>)}
            </select>
            {currenciesError ? <span role="alert" className="mt-1 block text-xs font-normal text-[#b42318]">{t("coupons.currencyLoadFailed")}</span> : null}
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.currencyHelper")}</span>
          </label>
          {draft.discount_type === "percent" ? (
            <label className="text-sm font-semibold text-[#31594d]">
              {t("coupons.maxDiscount")}
              <input value={draft.max_discount} onChange={(event) => updateDraft("max_discount", event.target.value)} inputMode="decimal" placeholder={t("coupons.maxDiscountPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
              <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.maxDiscountHelper")}</span>
            </label>
          ) : null}
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.minOrder")}
            <input value={draft.min_order_amount} onChange={(event) => updateDraft("min_order_amount", event.target.value)} inputMode="decimal" placeholder={t("coupons.minOrderPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.minOrderHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.startsAt")}
            <input type="datetime-local" value={draft.starts_at} onChange={(event) => updateDraft("starts_at", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.startsAtHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.endsAt")}
            <input type="datetime-local" value={draft.ends_at} onChange={(event) => updateDraft("ends_at", event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.expiryHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.usageLimit")}
            <input type="number" min={1} step={1} value={draft.usage_limit} onChange={(event) => updateDraft("usage_limit", event.target.value)} placeholder={t("coupons.usageLimitPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.usageLimitHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">
            {t("coupons.perCustomerLimit")}
            <input type="number" min={1} step={1} value={draft.per_customer_limit} onChange={(event) => updateDraft("per_customer_limit", event.target.value)} placeholder={t("coupons.usageLimitPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("coupons.perCustomerLimitHelper")}</span>
          </label>
          <div className="sm:col-span-2">
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#31594d]">
              <input type="checkbox" checked={draft.is_active} onChange={(event) => updateDraft("is_active", event.target.checked)} />
              {t("coupons.active")}
            </label>
            <p className="mt-1 text-xs text-[#52736a]">{t("coupons.activeHelper")}</p>
          </div>
        </div>
        {validationError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{validationError}</p> : null}
        <div className="mt-4 flex gap-2">
          <button type="button" disabled={pending || currenciesLoading} onClick={submitForReview} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {coupon ? t("coupons.saveChanges") : t("coupons.createCoupon")}
          </button>
          <button type="button" disabled={pending} onClick={onCancel} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#31594d] disabled:opacity-60">{t("currencyForms.cancel")}</button>
        </div>
      </section>
      <ConfirmationDialog
        open={confirmOpen}
        title={coupon ? t("coupons.confirmEditTitle") : t("coupons.confirmTitle")}
        description={description}
        confirmLabel={coupon ? t("coupons.saveChanges") : t("coupons.createCoupon")}
        cancelLabel={t("currencyForms.cancel")}
        pending={pending}
        error={serverError}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (!preparedFields || pending) return;
          onSave(preparedFields, coupon ? undefined : scope, coupon || scope !== "enterprise" ? undefined : tenantId);
        }}
      />
    </>
  );
}
