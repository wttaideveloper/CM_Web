"use client";

import { useTranslation } from "react-i18next";
import type { VerificationFeeCheckoutPayload } from "@ihp/physician-onboarding/types";
import type { PhysicianApplication } from "@ihp/physician-onboarding/types";
import type { PhysicianApplicationDraftInput } from "@ihp/physician-onboarding/types";
import { StripeVerificationPayment } from "./StripeVerificationPayment";
import { useProviderVerificationCheckout } from "./useProviderVerificationCheckout";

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
  const flow = useProviderVerificationCheckout(checkout, {
    applicationId: application.id,
    name: draft.full_name?.trim() || application.full_name || "",
    email: draft.email?.trim() || application.email || "",
    country: draft.country?.trim() || application.country || "",
  });
  const paymentGateway = flow.payment?.checkout.gateway;
  const clientSecret =
    paymentGateway === "stripe"
      ? checkoutStrings(flow.payment!.checkout, "client_secret")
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
          <dl className="grid gap-1 text-sm">
            <div className="flex justify-between gap-4">
              <dt>{t("fee.tax")}</dt>
              <dd>{flow.quote.charge_currency} {flow.quote.charge_tax}</dd>
            </div>
            <div className="flex justify-between gap-4 font-semibold">
              <dt>{t("fee.totalDue")}</dt>
              <dd>{flow.quote.charge_currency} {flow.quote.charge_total}</dd>
            </div>
          </dl>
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
