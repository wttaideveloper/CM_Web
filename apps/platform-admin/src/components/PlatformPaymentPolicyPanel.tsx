"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { getPaymentPolicy, savePaymentPolicy, type PaymentPolicyResponse } from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";
import { platformCommerceRequest } from "../lib/platform-commerce-client";

const BILLING_POLICY_QUERY_KEY = ["platform-commerce", "billing-policy"] as const;
const CARD_CLASS_NAME = "rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5";

/** Supported gateway identifiers for the platform billing policy. */
export type PlatformBillingGateway = PaymentPolicyResponse["platform_gateway"];

/** Supported settlement charging modes for the platform billing policy. */
export type PlatformSettlementMode = PaymentPolicyResponse["settlement_mode"];

/** Platform billing policy returned by the Commerce billing policy endpoint. */
export type PlatformBillingPolicy = PaymentPolicyResponse;

/** Editable form draft for the platform billing policy. */
export interface PlatformBillingPolicyDraft {
  enterprise_gateway_selection: boolean;
  platform_gateway: PlatformBillingGateway;
  settlement_mode: PlatformSettlementMode;
  hold_days: string;
  saved_methods_enabled: boolean;
}

const GATEWAY_OPTIONS: readonly { value: PlatformBillingGateway; labelKey: string }[] = [
  { value: "stripe", labelKey: "paymentPolicy.gateways.stripe" },
  { value: "razorpay", labelKey: "paymentPolicy.gateways.razorpay" },
  { value: "paypal", labelKey: "paymentPolicy.gateways.paypal" },
  { value: "plaid", labelKey: "paymentPolicy.gateways.plaid" },
  { value: "test", labelKey: "paymentPolicy.gateways.test" },
];

function isGateway(value: unknown): value is PlatformBillingGateway {
  return value === "stripe" || value === "razorpay" || value === "paypal" || value === "plaid" || value === "test";
}

function isSettlementMode(value: unknown): value is PlatformSettlementMode {
  return value === "manual" || value === "automatic";
}

/** Converts the validated API contract into editable form values. */
export function normalizePlatformBillingPolicy(policy: PlatformBillingPolicy): PlatformBillingPolicyDraft {
  return {
    enterprise_gateway_selection: policy.enterprise_gateway_selection,
    platform_gateway: policy.platform_gateway,
    settlement_mode: policy.settlement_mode,
    hold_days: String(policy.hold_days),
    saved_methods_enabled: policy.saved_methods_enabled,
  };
}

/** Localized validation errors returned when the form's clearing-hold value is invalid. */
export type PlatformBillingPolicyValidationError = "holdDaysWholeNumber" | "holdDaysRange";

/** Validates and converts a billing-policy draft into an API payload. */
export function validatePlatformBillingPolicyDraft(
  draft: PlatformBillingPolicyDraft,
): { value: PlatformBillingPolicy } | { error: PlatformBillingPolicyValidationError } {
  const holdDaysText = draft.hold_days.trim();
  if (!/^\d+$/.test(holdDaysText)) return { error: "holdDaysWholeNumber" };
  const holdDays = Number(holdDaysText);
  if (!Number.isInteger(holdDays) || holdDays < 0 || holdDays > 365) return { error: "holdDaysRange" };
  return {
    value: {
      enterprise_gateway_selection: draft.enterprise_gateway_selection,
      platform_gateway: draft.platform_gateway,
      settlement_mode: draft.settlement_mode,
      hold_days: holdDays,
      saved_methods_enabled: draft.saved_methods_enabled,
    },
  };
}

/** Renders the Super Admin platform billing policy editor. */
export default function PlatformPaymentPolicyPanel() {
  const { t } = useTranslation("platform");
  const policyQuery = useQuery({
    queryKey: BILLING_POLICY_QUERY_KEY,
    queryFn: () => getPaymentPolicy(platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });

  if (policyQuery.isPending) return <section className={CARD_CLASS_NAME} aria-busy="true" aria-label={t("paymentPolicy.loading")}><div className="h-6 w-56 animate-pulse rounded bg-[#edf3f0]" /></section>;
  if (policyQuery.isError) return <PolicyError onRetry={() => void policyQuery.refetch()} />;
  return <PolicyEditor initialPolicy={policyQuery.data} />;
}

function PolicyError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation("platform");
  return <section className={CARD_CLASS_NAME} role="alert"><h2 className="text-lg font-bold text-[#06201c]">{t("paymentPolicy.title")}</h2><p className="mt-2 text-sm text-[#b42318]">{t("paymentPolicy.loadFailed")}</p><button type="button" onClick={onRetry} className="mt-3 rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58]">{t("paymentPolicy.retry")}</button></section>;
}

function PolicyEditor({ initialPolicy }: { initialPolicy: PlatformBillingPolicy }) {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<PlatformBillingPolicyDraft>(() => normalizePlatformBillingPolicy(initialPolicy));
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<PlatformBillingPolicy | null>(null);
  const saveMutation = useMutation({
    mutationFn: (payload: PlatformBillingPolicy) => savePaymentPolicy(payload, platformCommerceRequest),
    onSuccess: async (saved) => {
      setConfirmSave(false);
      setValidationError(null);
      setSaveNotice(t("paymentPolicy.saved"));
      setDraft(normalizePlatformBillingPolicy(saved));
      await queryClient.invalidateQueries({ queryKey: BILLING_POLICY_QUERY_KEY });
    },
  });
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveNotice(null);
    const result = validatePlatformBillingPolicyDraft(draft);
    if ("error" in result) { setValidationError(t(`paymentPolicy.validation.${result.error}`)); return; }
    setValidationError(null);
    setPendingPayload(result.value);
    setConfirmSave(true);
  };

  return (
    <section className={CARD_CLASS_NAME} aria-labelledby="platform-payment-policy-title">
      <h2 id="platform-payment-policy-title" className="text-lg font-bold text-[#06201c]">{t("paymentPolicy.title")}</h2>
      <form className="mt-4 space-y-4" onSubmit={onSubmit}>
        <fieldset className="rounded-xl border border-[#edf3f0] p-4"><legend className="px-1 text-sm font-semibold text-[#31594d]">{t("paymentPolicy.gatewayControlMode")}</legend><div className="mt-2 flex flex-col gap-2 sm:flex-row sm:gap-6"><label className="flex items-center gap-2 text-sm"><input type="radio" checked={!draft.enterprise_gateway_selection} onChange={() => setDraft((current) => ({ ...current, enterprise_gateway_selection: false }))} />{t("paymentPolicy.platformControlledMode")}</label><label className="flex items-center gap-2 text-sm"><input type="radio" checked={draft.enterprise_gateway_selection} onChange={() => setDraft((current) => ({ ...current, enterprise_gateway_selection: true }))} />{t("paymentPolicy.openMode")}</label></div><p className="mt-2 text-sm leading-5 text-[#52736a]" role="status">{t(draft.enterprise_gateway_selection ? "paymentPolicy.openModeHelper" : "paymentPolicy.platformControlledHelper", { gateway: t(`paymentPolicy.gateways.${draft.platform_gateway}`) })}</p></fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">{t("paymentPolicy.defaultPlatformGateway")}<select value={draft.platform_gateway} onChange={(event) => setDraft((current) => ({ ...current, platform_gateway: isGateway(event.target.value) ? event.target.value : current.platform_gateway }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3">{GATEWAY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{t(option.labelKey)}</option>)}</select><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("paymentPolicy.defaultGatewayHelper")}</span></label>
          <label className="text-sm font-semibold">{t("paymentPolicy.settlementMode")}<select value={draft.settlement_mode} onChange={(event) => setDraft((current) => ({ ...current, settlement_mode: isSettlementMode(event.target.value) ? event.target.value : current.settlement_mode }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3"><option value="manual">{t("paymentPolicy.manual")}</option><option value="automatic">{t("paymentPolicy.automatic")}</option></select><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("paymentPolicy.settlementModeHelper")}</span></label>
          <label className="text-sm font-semibold">{t("paymentPolicy.clearingHoldDays")}<input type="number" min={0} max={365} value={draft.hold_days} placeholder={t("paymentPolicy.clearingHoldDaysPlaceholder")} onChange={(event) => setDraft((current) => ({ ...current, hold_days: event.target.value }))} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 placeholder:text-[#52736a]" /><span className="mt-1 block text-xs font-normal text-[#52736a]">{t("paymentPolicy.clearingHoldDaysHelper")}</span></label>
          <label className="flex items-start gap-3 text-sm font-semibold"><input type="checkbox" checked={draft.saved_methods_enabled} onChange={(event) => setDraft((current) => ({ ...current, saved_methods_enabled: event.target.checked }))} /><span>{t("paymentPolicy.savedMethods")}<span className="mt-1 block text-xs font-normal text-[#52736a]">{t("paymentPolicy.savedMethodsHelper")}</span></span></label>
        </div>
        {validationError ? <p role="alert" className="text-sm text-[#b42318]">{validationError}</p> : null}
        {saveMutation.isError ? <p role="alert" className="text-sm text-[#b42318]">{t("paymentPolicy.saveFailed")}</p> : null}
        {saveNotice ? <p role="status" className="text-sm text-[#167550]">{saveNotice}</p> : null}
        <button type="submit" disabled={saveMutation.isPending} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{saveMutation.isPending ? t("paymentPolicy.saving") : t("paymentPolicy.save")}</button>
      </form>
      <ConfirmationDialog
        open={confirmSave}
        title={t("paymentPolicy.confirmTitle")}
        description={t("paymentPolicy.confirmDescription", {
          mode: pendingPayload?.enterprise_gateway_selection ? t("paymentPolicy.openMode") : t("paymentPolicy.platformControlledMode"),
          gateway: t(`paymentPolicy.gateways.${pendingPayload?.platform_gateway ?? draft.platform_gateway}`),
          settlementMode: t(`paymentPolicy.${pendingPayload?.settlement_mode ?? draft.settlement_mode}`),
          holdDays: pendingPayload?.hold_days ?? draft.hold_days,
          savedMethods: pendingPayload?.saved_methods_enabled ? t("paymentPolicy.enabled") : t("paymentPolicy.disabled"),
        })}
        confirmLabel={t("paymentPolicy.confirm")}
        pending={saveMutation.isPending}
        error={saveMutation.isError ? t("paymentPolicy.saveFailed") : null}
        cancelLabel={t("paymentPolicy.cancel")}
        onCancel={() => setConfirmSave(false)}
        onConfirm={() => {
          if (pendingPayload) saveMutation.mutate(pendingPayload);
        }}
      />
    </section>
  );
}
