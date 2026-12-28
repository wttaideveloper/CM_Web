"use client";

import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { VerificationFeeCheckoutPayload } from "@ihp/physician-onboarding/types";
import { physicianQueryKeys } from "@ihp/physician-onboarding/service";
import {
  createVerificationPayment,
  getVerificationPaymentQuote,
  getVerificationPaymentCheckout,
  verifyVerificationPayment,
  VerificationPaymentApiError,
  type VerificationPaymentCreated,
  type VerificationBillingField,
  type VerificationPaymentQuote,
  type VerificationPaymentRequest,
} from "./provider-verification-payment";
import {
  collectRazorpayVerification,
  RazorpayCheckoutCancelledError,
  type RazorpayCheckoutResult,
} from "./razorpay-verification-checkout";

interface ApplicantBilling {
  applicationId: string;
  name: string;
  email: string;
  country: string;
  state?: string;
  city?: string;
  postal_code?: string;
  address_line1?: string;
  address_line2?: string;
  tax_id?: string;
  is_business?: boolean;
}

const BILLING_FIELD_TRANSLATION_KEYS: Record<VerificationBillingField, string> = {
  name: "billingName",
  email: "billingEmail",
  country: "country",
  state: "state",
  city: "city",
  postal_code: "postalCode",
  address_line1: "addressLine1",
  address_line2: "addressLine2",
  tax_id: "taxId",
  is_business: "businessCustomer",
};

export function useProviderVerificationCheckout(
  checkout: VerificationFeeCheckoutPayload,
  applicant: ApplicantBilling,
) {
  const { t } = useTranslation("physicianOnboarding");
  const { t: tShell } = useTranslation("shell");
  const queryClient = useQueryClient();
  const [quote, setQuote] = useState<VerificationPaymentQuote | null>(null);
  const [payment, setPayment] = useState<VerificationPaymentCreated | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [razorpayResult, setRazorpayResult] =
    useState<RazorpayCheckoutResult | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  const paymentErrorMessage = (apiError: VerificationPaymentApiError) => {
    if (
      apiError.code !== "BILLING_ADDRESS_INCOMPLETE" ||
      !apiError.field ||
      !apiError.validationKind
    ) {
      return apiError.message;
    }
    const field = tShell(
      `paymentFlow.${BILLING_FIELD_TRANSLATION_KEYS[apiError.field]}`,
    );
    return tShell(
      apiError.validationKind === "required"
        ? "paymentFlow.billingFieldRequired"
        : "paymentFlow.billingFieldInvalid",
      { field },
    );
  };

  const request: VerificationPaymentRequest = {
    purchase_type: checkout.purchase_type,
    purchase_id: checkout.purchase_id,
    currency: checkout.currency,
    billing: {
      name: applicant.name,
      email: applicant.email,
      country: applicant.country,
      state: applicant.state,
      city: applicant.city,
      postal_code: applicant.postal_code,
      address_line1: applicant.address_line1,
      address_line2: applicant.address_line2,
      tax_id: applicant.tax_id,
      is_business: applicant.is_business ?? false,
    },
  };

  const refreshFee = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: physicianQueryKeys.myVerificationFee,
      }),
      queryClient.invalidateQueries({
        queryKey: physicianQueryKeys.myApplication,
      }),
    ]);
  }, [queryClient]);

  const clearCheckout = () => {
    setPayment(null);
    setQuote(null);
    setRazorpayResult(null);
    idempotencyKey.current = null;
  };

  const verify = useCallback(
    async (paymentId: string, clientData: Record<string, string>) => {
      const result = await verifyVerificationPayment(paymentId, clientData);
      await refreshFee();
      if (result.status !== "succeeded") {
        throw new Error(
          t("fee.paymentNotCompleted", { status: result.status }),
        );
      }
      setPayment(null);
      setQuote(null);
      setRazorpayResult(null);
      idempotencyKey.current = null;
      setCancelled(false);
      setNotice(t("fee.paymentSuccess"));
      setError(null);
    },
    [refreshFee, t],
  );

  const startQuote = async () => {
    if (busy) return;
    if (
      !applicant.applicationId ||
      !applicant.name.trim() ||
      !applicant.email.trim() ||
      !applicant.country.trim()
    ) {
      setError(t("fee.billingDetailsMissing"));
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    setCancelled(false);
    try {
      const nextQuote = await getVerificationPaymentQuote(request);
      if (nextQuote.gateway === "stripe" || nextQuote.gateway === "razorpay" ||
          nextQuote.gateway === "paypal" || nextQuote.gateway === "test") {
        setQuote(nextQuote);
        setPayment(null);
        setRazorpayResult(null);
        idempotencyKey.current = null;
      } else {
        throw new Error(t("fee.gatewayUnsupported"));
      }
    } catch (caught) {
      if (caught instanceof VerificationPaymentApiError
        && caught.code === "SHIPPING_COUNTRY_REQUIRED") {
        setError(caught.message);
      } else if (caught instanceof VerificationPaymentApiError
        && caught.code === "PRODUCT_NOT_SHIPPABLE") {
        setError(caught.message);
      } else if (caught instanceof VerificationPaymentApiError
        && caught.status === 503
        && caught.code === "RATES_UNAVAILABLE") {
        setError(caught.missing.length
          ? tShell("paymentFlow.ratesUnavailableWithMissing", { missing: caught.missing.join(", ") })
          : tShell("paymentFlow.ratesUnavailable"));
      } else if (caught instanceof VerificationPaymentApiError && caught.code === "unsupported_tax_country") {
        setError(tShell("paymentFlow.unsupportedTaxCountry"));
      } else if (caught instanceof VerificationPaymentApiError && caught.code === "tax_class_missing") {
        setError(tShell("paymentFlow.taxClassMissing"));
      } else if (caught instanceof VerificationPaymentApiError && caught.code === "tax_calculation_unavailable") {
        setError(tShell("paymentFlow.taxCalculationUnavailable"));
      } else if (caught instanceof VerificationPaymentApiError
        && caught.status === 503
        && caught.code === "CHECKOUT_EXCHANGE_RATE_UNAVAILABLE") {
        setError(tShell("paymentFlow.checkoutExchangeRateUnavailable"));
      } else if (caught instanceof VerificationPaymentApiError && caught.status === 422) {
        setError(paymentErrorMessage(caught));
      } else {
        setError(caught instanceof Error ? caught.message : t("errors.generic"));
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmQuote = async () => {
    if (!quote || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    setCancelled(false);
    try {
      const returnUrl = new URL(
        "/onboarding/individual?provider_payment_return=1",
        window.location.origin,
      ).toString();
      const created = await createVerificationPayment(
        { ...request, quote_key: quote.quote_key, return_url: returnUrl },
        idempotencyKey.current ?? (idempotencyKey.current = crypto.randomUUID()),
      );
      if (created.checkout.gateway === "stripe" && !created.checkout.publishable_key) {
        const checkout = await getVerificationPaymentCheckout(created.payment.id);
        created.checkout = {
          ...created.checkout,
          ...checkout.checkout,
        };
      }
      if (created.checkout.gateway !== quote.gateway) {
        setQuote(null);
        idempotencyKey.current = null;
        throw new Error(t("fee.gatewayChanged"));
      }
      setPayment(created);
      if (created.checkout.gateway === "paypal") {
        const approvalUrl = created.checkout.approval_url;
        const orderId = created.checkout.order_id;
        if (typeof approvalUrl !== "string" || typeof orderId !== "string") {
          throw new Error(t("fee.checkoutDetailsMissing"));
        }
        const approval = new URL(approvalUrl);
        if (
          approval.protocol !== "https:" ||
          !/(^|\.)paypal\.com$/i.test(approval.hostname)
        ) {
          throw new Error(t("fee.checkoutDetailsMissing"));
        }
        window.location.assign(approvalUrl);
        return;
      }
      if (created.checkout.gateway === "razorpay") {
        let result: RazorpayCheckoutResult;
        try {
          result = await collectRazorpayVerification(created, {
            name: applicant.name,
            email: applicant.email,
          });
        } catch (caught) {
          if (caught instanceof RazorpayCheckoutCancelledError) {
            clearCheckout();
            setCancelled(true);
            setNotice(t("fee.paymentCancelled"));
            await refreshFee();
            return;
          }
          clearCheckout();
          throw caught;
        }
        setRazorpayResult(result);
        await verify(created.payment.id, {
          razorpay_order_id: result.razorpay_order_id,
          razorpay_payment_id: result.razorpay_payment_id,
          razorpay_signature: result.razorpay_signature,
        });
      }
    } catch (caught) {
      if (caught instanceof VerificationPaymentApiError
        && (caught.code === "quote_expired" || caught.code === "quote_invalidated")) {
        setQuote(null);
        idempotencyKey.current = null;
        setNotice(null);
        setError(caught.code === "quote_expired"
          ? tShell("paymentFlow.quoteExpired")
          : tShell("paymentFlow.quoteInvalidated"));
        try {
          const nextQuote = await getVerificationPaymentQuote(request);
          setQuote(nextQuote);
          setError(tShell("paymentFlow.quoteRefreshed"));
        } catch (refreshError) {
          setError(refreshError instanceof Error ? refreshError.message : t("errors.generic"));
        }
      } else if (caught instanceof VerificationPaymentApiError
        && (caught.code === "SHIPPING_COUNTRY_REQUIRED" || caught.code === "PRODUCT_NOT_SHIPPABLE")) {
        setError(caught.message);
      } else if (caught instanceof VerificationPaymentApiError && caught.code === "unsupported_tax_country") {
        setError(tShell("paymentFlow.unsupportedTaxCountry"));
      } else if (caught instanceof VerificationPaymentApiError && caught.code === "tax_class_missing") {
        setError(tShell("paymentFlow.taxClassMissing"));
      } else if (caught instanceof VerificationPaymentApiError && caught.code === "tax_calculation_unavailable") {
        setError(tShell("paymentFlow.taxCalculationUnavailable"));
      } else if (caught instanceof VerificationPaymentApiError
        && caught.status === 503
        && caught.code === "CHECKOUT_EXCHANGE_RATE_UNAVAILABLE") {
        setError(tShell("paymentFlow.checkoutExchangeRateUnavailable"));
      } else if (caught instanceof VerificationPaymentApiError && caught.status === 422) {
        setError(paymentErrorMessage(caught));
      } else {
        setError(caught instanceof Error ? caught.message : t("errors.generic"));
      }
    } finally {
      setBusy(false);
    }
  };

  const verifyStripe = async (paymentIntentId: string) => {
    if (!payment || busy) return;
    setBusy(true);
    setError(null);
    try {
      await verify(payment.payment.id, { payment_intent_id: paymentIntentId });
    } finally {
      setBusy(false);
    }
  };
  const verifyTest = async (token: string) => {
    if (!payment || busy) return;
    setBusy(true);
    setError(null);
    try {
      await verify(payment.payment.id, { test_token: token });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const retryRazorpayVerification = async () => {
    if (!payment || !razorpayResult || busy) return;
    setBusy(true);
    setError(null);
    try {
      await verify(payment.payment.id, {
        razorpay_order_id: razorpayResult.razorpay_order_id,
        razorpay_payment_id: razorpayResult.razorpay_payment_id,
        razorpay_signature: razorpayResult.razorpay_signature,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const cancelCheckout = async () => {
    if (busy) return;
    clearCheckout();
    setError(null);
    setCancelled(true);
    setNotice(t("fee.paymentCancelled"));
    setBusy(true);
    try {
      await refreshFee();
    } catch (caught) {
      setCancelled(false);
      setNotice(null);
      setError(caught instanceof Error ? caught.message : t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  return {
    quote,
    payment,
    error,
    notice,
    cancelled,
    busy,
    startQuote,
    confirmQuote,
    verifyStripe,
    verifyTest,
    razorpayResult,
    retryRazorpayVerification,
    cancelCheckout,
  };
}
