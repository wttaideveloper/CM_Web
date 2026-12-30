"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getServiceFeePolicy, updateServiceFeePolicy, type ServiceFeePolicy, type ServiceFeePolicyUpdatePayload, type ServiceFeePurchaseType, type ServiceFeePurchaseTypeOverride } from "@ihp/commerce";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";

const POLICY_QUERY_KEY = ["platform-commerce", "finance", "service-fee-policy"] as const;
const PURCHASE_TYPES: readonly ServiceFeePurchaseType[] = ["cart_order", "service_order", "event_order", "training_order", "custom"];
const DECIMAL_PATTERN = /^\d+(?:\.\d{1,6})?$/;

function isPurchaseType(value: string): value is ServiceFeePurchaseType {
  return PURCHASE_TYPES.some((purchaseType) => purchaseType === value);
}

/** Renders the Super Admin buyer service-fee policy editor. */
export default function PlatformServiceFeePolicyPanel() {
  const { t } = useTranslation("platform");
  const query = useQuery({
    queryKey: POLICY_QUERY_KEY,
    queryFn: () => getServiceFeePolicy(platformCommerceRequest),
    staleTime: 30_000,
    retry: false,
  });

  if (query.isPending) {
    return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5" aria-busy="true"><p role="status">{t("serviceFeePolicy.loading")}</p></section>;
  }
  if (query.isError) {
    return <section className="rounded-2xl border border-[#f3d5d1] bg-white p-5" role="alert">
      <h2 className="text-lg font-bold">{t("serviceFeePolicy.title")}</h2>
      <p className="mt-2 text-sm text-[#b42318]">{t("serviceFeePolicy.loadFailed")}</p>
      <button type="button" onClick={() => void query.refetch()} className="mt-3 rounded-full border border-[#d7e5df] px-4 py-2">{t("serviceFeePolicy.retry")}</button>
    </section>;
  }
  return <PolicyEditor initialPolicy={query.data} />;
}

function PolicyEditor({ initialPolicy }: { initialPolicy: ServiceFeePolicy }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ServiceFeePolicy>(() => ({ ...initialPolicy, purchase_types: { ...initialPolicy.purchase_types } }));
  const [validationError, setValidationError] = useState<string | null>(null);
  const saveMutation = useMutation({
    mutationFn: (payload: ServiceFeePolicyUpdatePayload) => updateServiceFeePolicy(payload, platformCommerceRequest),
    onSuccess: async (saved) => {
      setDraft({ ...saved, purchase_types: { ...saved.purchase_types } });
      await queryClient.invalidateQueries({ queryKey: POLICY_QUERY_KEY });
    },
  });
  const update = <K extends keyof ServiceFeePolicy>(key: K, value: ServiceFeePolicy[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft.label.trim().length < 1 || draft.label.trim().length > 60) {
      setValidationError(t("serviceFeePolicy.validation.label"));
      return;
    }
    const feeValuesAreValid = [draft.percent, draft.fixed, draft.min, draft.max]
      .every((value) => value === null || DECIMAL_PATTERN.test(value));
    const purchaseTypeValuesAreValid = Object.values(draft.purchase_types).every((override) =>
      override === undefined
      || [override.percent, override.fixed, override.min, override.max].every((value) => value === undefined || value === null || DECIMAL_PATTERN.test(value)));
    if (!feeValuesAreValid || !purchaseTypeValuesAreValid) {
      setValidationError(t("serviceFeePolicy.validation.amount"));
      return;
    }
    if (draft.buyer_service_fee_taxable && draft.tax_supplier_country !== null && draft.tax_supplier_country.trim().length !== 2) {
      setValidationError(t("serviceFeePolicy.validation.country"));
      return;
    }
    setValidationError(null);
    saveMutation.mutate({
      enabled: draft.enabled,
      percent: draft.percent,
      fixed: draft.fixed,
      currency: draft.currency?.trim().toUpperCase() || null,
      min: draft.min,
      max: draft.max,
      label: draft.label.trim(),
      refundable: draft.refundable,
      buyer_service_fee_taxable: draft.buyer_service_fee_taxable,
      tax_class: draft.buyer_service_fee_taxable ? draft.tax_class?.trim() || null : null,
      tax_supplier_country: draft.buyer_service_fee_taxable ? draft.tax_supplier_country?.trim().toUpperCase() || null : null,
      tax_supplier_state: draft.buyer_service_fee_taxable ? draft.tax_supplier_state?.trim() || null : null,
      purchase_types: { ...draft.purchase_types },
    });
  };
  const warningPresent = draft.warning === "service_fee_taxable_but_no_tax_rule"
    || draft.warnings?.includes("service_fee_taxable_but_no_tax_rule") === true;
  const availableTypes = PURCHASE_TYPES.filter((type) => !(type in draft.purchase_types));

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="buyer-service-fee-policy-title">
      <h2 id="buyer-service-fee-policy-title" className="text-lg font-bold text-[#06201c]">{t("serviceFeePolicy.title")}</h2>
      <p className="mt-1 text-sm text-[#52736a]">{t("serviceFeePolicy.description")}</p>
      {warningPresent ? <p role="status" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{t("serviceFeePolicy.taxRuleWarning")}</p> : null}
      <form className="mt-4 space-y-5" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.enabled} onChange={(event) => update("enabled", event.target.checked)} />{t("serviceFeePolicy.enabled")}</label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.refundable} onChange={(event) => update("refundable", event.target.checked)} />{t("serviceFeePolicy.refundable")}</label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.buyer_service_fee_taxable} onChange={(event) => update("buyer_service_fee_taxable", event.target.checked)} />{t("serviceFeePolicy.taxable")}</label>
          <label className="text-sm font-semibold">{t("serviceFeePolicy.label")}<input required maxLength={60} value={draft.label} onChange={(event) => update("label", event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>
          <DecimalField label={t("serviceFeePolicy.percent")} value={draft.percent} onChange={(value) => update("percent", value)} />
          <DecimalField label={t("serviceFeePolicy.fixed")} value={draft.fixed} onChange={(value) => update("fixed", value)} />
          <TextField label={t("serviceFeePolicy.currency")} value={draft.currency ?? ""} onChange={(value) => update("currency", value || null)} />
          <NullableDecimalField label={t("serviceFeePolicy.minimum")} value={draft.min} onChange={(value) => update("min", value)} />
          <NullableDecimalField label={t("serviceFeePolicy.maximum")} value={draft.max} onChange={(value) => update("max", value)} />
        </div>
        {draft.buyer_service_fee_taxable ? (
          <fieldset className="rounded-xl border border-[#edf3f0] p-4">
            <legend className="px-1 text-sm font-semibold">{t("serviceFeePolicy.taxDetails")}</legend>
            <p className="mb-3 text-xs text-[#52736a]">{t("serviceFeePolicy.taxHelper")}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField label={t("serviceFeePolicy.taxClass")} value={draft.tax_class ?? ""} onChange={(value) => update("tax_class", value || null)} />
              <TextField label={t("serviceFeePolicy.supplierCountry")} value={draft.tax_supplier_country ?? ""} maxLength={2} onChange={(value) => update("tax_supplier_country", value || null)} />
              <TextField label={t("serviceFeePolicy.supplierState")} value={draft.tax_supplier_state ?? ""} onChange={(value) => update("tax_supplier_state", value || null)} />
            </div>
          </fieldset>
        ) : null}
        <PurchaseTypeOverrides
          purchaseTypes={draft.purchase_types}
          availableTypes={availableTypes}
          onChange={(purchase_types) => update("purchase_types", purchase_types)}
        />
        {validationError ? <p role="alert" className="text-sm text-[#b42318]">{validationError}</p> : null}
        {saveMutation.isError ? <p role="alert" className="text-sm text-[#b42318]">{t("serviceFeePolicy.saveFailed")}</p> : null}
        {saveMutation.isSuccess ? <p role="status" className="text-sm text-[#167550]">{t("serviceFeePolicy.saved")}</p> : null}
        <button type="submit" disabled={saveMutation.isPending} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
          {saveMutation.isPending ? t("serviceFeePolicy.saving") : t("serviceFeePolicy.save")}
        </button>
      </form>
    </section>
  );
}

function PurchaseTypeOverrides({
  purchaseTypes,
  availableTypes,
  onChange,
}: {
  purchaseTypes: ServiceFeePolicy["purchase_types"];
  availableTypes: readonly ServiceFeePurchaseType[];
  onChange: (value: ServiceFeePolicy["purchase_types"]) => void;
}) {
  const { t } = useTranslation("platform");
  const [newType, setNewType] = useState<ServiceFeePurchaseType | "">("");
  const addOverride = () => {
    if (!newType || newType in purchaseTypes) return;
    onChange({ ...purchaseTypes, [newType]: { enabled: true } });
    setNewType("");
  };
  const updateOverride = (type: ServiceFeePurchaseType, value: ServiceFeePurchaseTypeOverride) => {
    onChange({ ...purchaseTypes, [type]: value });
  };
  const removeOverride = (type: ServiceFeePurchaseType) => {
    const next = { ...purchaseTypes };
    delete next[type];
    onChange(next);
  };
  return (
    <fieldset className="rounded-xl border border-[#edf3f0] p-4">
      <legend className="px-1 text-sm font-semibold">{t("serviceFeePolicy.purchaseTypes")}</legend>
      <p className="mb-3 text-xs text-[#52736a]">{t("serviceFeePolicy.purchaseTypesHelper")}</p>
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="service-fee-new-purchase-type">{t("serviceFeePolicy.addPurchaseType")}</label>
        <select id="service-fee-new-purchase-type" value={newType} onChange={(event) => setNewType(isPurchaseType(event.target.value) ? event.target.value : "")} className="h-10 rounded-lg border border-[#d7e5df] px-3">
          <option value="">{t("serviceFeePolicy.choosePurchaseType")}</option>
          {availableTypes.map((type) => <option key={type} value={type}>{t(`serviceFeePolicy.types.${type}`)}</option>)}
        </select>
        <button type="button" disabled={!newType} onClick={addOverride} className="rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold disabled:opacity-50">{t("serviceFeePolicy.addOverride")}</button>
      </div>
      <div className="mt-3 space-y-3">
        {PURCHASE_TYPES.filter((type) => type in purchaseTypes).map((type) => {
          const value = purchaseTypes[type] ?? {};
          return <div key={type} className="rounded-lg border border-[#edf3f0] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={value.enabled ?? true} onChange={(event) => updateOverride(type, { ...value, enabled: event.target.checked })} />{t(`serviceFeePolicy.types.${type}`)}</label>
              <button type="button" onClick={() => removeOverride(type)} className="rounded-full border border-[#d7e5df] px-3 py-1 text-xs font-semibold">{t("serviceFeePolicy.removeOverride")}</button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <DecimalField label={t("serviceFeePolicy.percent")} value={value.percent ?? ""} onChange={(percent) => updateOverride(type, { ...value, percent: percent || undefined })} />
              <DecimalField label={t("serviceFeePolicy.fixed")} value={value.fixed ?? ""} onChange={(fixed) => updateOverride(type, { ...value, fixed: fixed || undefined })} />
              <NullableDecimalField label={t("serviceFeePolicy.minimum")} value={value.min ?? null} onChange={(min) => updateOverride(type, { ...value, min })} />
              <NullableDecimalField label={t("serviceFeePolicy.maximum")} value={value.max ?? null} onChange={(max) => updateOverride(type, { ...value, max })} />
            </div>
          </div>;
        })}
      </div>
      <p className="mt-3 text-xs text-[#52736a]">{t("serviceFeePolicy.excludedPurchaseTypes")}</p>
    </fieldset>
  );
}

function DecimalField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="text-sm font-semibold">{label}<input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>;
}

function NullableDecimalField({ label, value, onChange }: { label: string; value: string | null; onChange: (value: string | null) => void }) {
  return <label className="text-sm font-semibold">{label}<input inputMode="decimal" value={value ?? ""} onChange={(event) => onChange(event.target.value || null)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>;
}

function TextField({ label, value, onChange, maxLength }: { label: string; value: string; onChange: (value: string) => void; maxLength?: number }) {
  return <label className="text-sm font-semibold">{label}<input maxLength={maxLength} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" /></label>;
}
