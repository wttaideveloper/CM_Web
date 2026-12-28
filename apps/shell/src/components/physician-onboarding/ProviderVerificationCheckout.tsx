"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { VerificationFeeCheckoutPayload } from "@ihp/physician-onboarding/types";
import type { PhysicianApplication } from "@ihp/physician-onboarding/types";
import type { PhysicianApplicationDraftInput } from "@ihp/physician-onboarding/types";
import { StripeVerificationPayment } from "./StripeVerificationPayment";
import { useProviderVerificationCheckout } from "./useProviderVerificationCheckout";
import ShellQuoteSummary from "../payment/ShellQuoteSummary";

interface Props {
  checkout: VerificationFeeCheckoutPayload;
  application: PhysicianApplication;
  draft: PhysicianApplicationDraftInput;
}

function checkoutStrings(checkout: Record<string, unknown>, key: string) {
  const value = checkout[key];
  return typeof value === "string" ? value : "";
}

function testTokens(checkout: Record<string, unknown>) {
  const tokens = checkout.test_tokens;
  return Array.isArray(tokens)
    ? tokens.filter((token): token is string => typeof token === "string")
    : [];
}

export function ProviderVerificationCheckout({
  checkout,
  application,
  draft,
}: Props) {
  const { t } = useTranslation("physicianOnboarding");
  const { t: tShell } = useTranslation("shell");
  const [billingCountry, setBillingCountry] = useState(draft.country?.trim() || application.country || "");
  const [billingState, setBillingState] = useState("");
  const [billingCity, setBillingCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [taxId, setTaxId] = useState("");
  const [isBusiness, setIsBusiness] = useState(false);
  const flow = useProviderVerificationCheckout(checkout, {
    applicationId: application.id,
    name: draft.full_name?.trim() || application.full_name || "",
    email: draft.email?.trim() || application.email || "",
    country: billingCountry,
    state: billingState,
    city: billingCity,
    postal_code: postalCode,
    address_line1: addressLine1,
    address_line2: addressLine2,
    tax_id: taxId,
    is_business: isBusiness,
  });
  const paymentGateway = flow.payment?.checkout.gateway;
  const clientSecret =
    paymentGateway === "stripe"
      ? checkoutStrings(flow.payment!.checkout, "client_secret")
      : "";
  const publishableKey =
    paymentGateway === "stripe"
      ? checkoutStrings(flow.payment!.checkout, "publishable_key")
      : "";

  return (
    <div className="space-y-3">
      {flow.error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {flow.error}
        </p>
      ) : null}
      {flow.notice && flow.cancelled ? (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {flow.notice}
        </p>
      ) : null}
      {flow.notice && !flow.cancelled ? (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {flow.notice}
        </p>
      ) : null}
      {!flow.payment ? (
        <fieldset className="space-y-3 rounded-xl border border-[#e1ebe6] p-4">
          <legend className="px-1 text-sm font-bold text-[#06201c]">{tShell("paymentFlow.billingTaxAddress")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-[#31594d]">{tShell("paymentFlow.country")}
              <input value={billingCountry} onChange={(event) => setBillingCountry(event.target.value.toUpperCase())} maxLength={2} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{tShell("paymentFlow.state")}
              <input value={billingState} onChange={(event) => setBillingState(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{tShell("paymentFlow.city")}
              <input value={billingCity} onChange={(event) => setBillingCity(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{tShell("paymentFlow.postalCode")}
              <input value={postalCode} onChange={(event) => setPostalCode(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{tShell("paymentFlow.addressLine1")}
              <input value={addressLine1} onChange={(event) => setAddressLine1(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{tShell("paymentFlow.addressLine2")}
              <input value={addressLine2} onChange={(event) => setAddressLine2(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-[#31594d]">{tShell("paymentFlow.taxId")}
              <input value={taxId} onChange={(event) => setTaxId(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 font-normal" />
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm font-semibold text-[#31594d]">
              <input type="checkbox" checked={isBusiness} onChange={(event) => setIsBusiness(event.target.checked)} />
              {tShell("paymentFlow.businessCustomer")}
            </label>
          </div>
        </fieldset>
      ) : null}
      {flow.quote || flow.payment ? (
        <button
          type="button"
          disabled={flow.busy}
          onClick={() => void flow.cancelCheckout()}
          className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#52736a] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
        >
          {t("fee.cancelCheckout")}
        </button>
      ) : null}

      {!flow.quote && !flow.payment ? (
        <div className="space-y-1">
          <button
            type="button"
            disabled={flow.busy}
            onClick={() => void flow.startQuote()}
            className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
          >
            {flow.busy ? t("fee.preparingQuote") : t("fee.payNow")}
          </button>
          <p className="text-xs text-[#52736a]">{t("fee.help.payNow")}</p>
        </div>
      ) : null}

      {flow.quote && !flow.payment ? (
        <div className="space-y-3 rounded-xl border border-[#e1ebe6] bg-[#f7fbf9] p-4">
          <h3 className="text-sm font-semibold text-[#06201c]">
            {t("fee.quoteTitle")}
          </h3>
          <p className="text-xs text-[#52736a]">
            {flow.quote.description || t("fee.quoteDescription")}
          </p>
          <ShellQuoteSummary quote={flow.quote} />
          <div className="space-y-1">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={flow.busy}
                onClick={() => void flow.confirmQuote()}
                className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
              >
                {flow.busy ? t("fee.paying") : t("fee.confirmPayment")}
              </button>
              <button
                type="button"
                disabled={flow.busy}
                onClick={() => void flow.startQuote()}
                className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
              >
                {t("fee.refreshQuote")}
              </button>
            </div>
            <p className="text-xs text-[#52736a]">
              {t("fee.help.confirmPayment")} · {t("fee.help.refreshQuote")}
            </p>
          </div>
        </div>
      ) : null}

      {flow.payment && paymentGateway === "stripe" ? (
        <StripeVerificationPayment
          clientSecret={clientSecret}
          publishableKey={publishableKey || null}
          onConfirmed={(id) =>
            flow.verifyStripe(id) ??
            Promise.reject(new Error(t("fee.paymentResultUnavailable")))
          }
        />
      ) : null}

      {flow.payment && paymentGateway === "test" ? (
        <div className="space-y-2 rounded-xl border border-[#e1ebe6] p-4">
          <p className="text-sm font-semibold">{t("fee.testGatewayTitle")}</p>
          {testTokens(flow.payment.checkout).length > 0 ? (
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-2">
                {testTokens(flow.payment.checkout).map((token) => (
                  <button
                    key={token}
                    type="button"
                    disabled={flow.busy}
                    onClick={() => void flow.verifyTest(token)}
                    className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
                  >
                    {token}
                  </button>
                ))}
              </div>
              <p className="text-xs text-[#52736a]">{t("fee.help.testToken")}</p>
            </div>
          ) : (
            <p role="alert" className="text-sm text-red-700">
              {t("fee.checkoutDetailsMissing")}
            </p>
          )}
        </div>
      ) : null}

      {flow.payment && paymentGateway === "paypal" ? (
        <p role="status" className="text-sm text-[#52736a]">
          {t("fee.redirectingToGateway")}
        </p>
      ) : null}
      {flow.payment && paymentGateway === "razorpay" ? (
        <div className="space-y-2">
          <p role="status" className="text-sm text-[#52736a]">
            {flow.razorpayResult
              ? t("fee.razorpayVerificationPending")
              : t("fee.processingPayment")}
          </p>
          {flow.razorpayResult ? (
            <div className="space-y-1">
              <button
                type="button"
                disabled={flow.busy}
                onClick={() => void flow.retryRazorpayVerification()}
                className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
              >
                {flow.busy
                  ? t("fee.paying")
                  : t("fee.retryPaymentVerification")}
              </button>
              <p className="text-xs text-[#52736a]">
                {t("fee.help.retryVerification")}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
      {flow.busy && !flow.quote && !flow.payment ? (
        <p role="status" className="text-sm text-[#52736a]">
          {t("fee.processingPayment")}
        </p>
      ) : null}
    </div>
  );
}
