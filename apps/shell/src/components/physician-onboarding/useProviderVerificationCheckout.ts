"use client";

import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { VerificationFeeCheckoutPayload } from "@ihp/physician-onboarding/types";
import { physicianQueryKeys } from "@ihp/physician-onboarding/service";
import {
  createVerificationPayment,
  getVerificationPaymentQuote,
  verifyVerificationPayment,
  type VerificationPaymentCreated,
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
}

export function useProviderVerificationCheckout(
  checkout: VerificationFeeCheckoutPayload,
  applicant: ApplicantBilling,
) {
  const { t } = useTranslation("physicianOnboarding");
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

  const request: VerificationPaymentRequest = {
    purchase_type: checkout.purchase_type,
    purchase_id: checkout.purchase_id,
    currency: checkout.currency,
    billing: {
      name: applicant.name,
      email: applicant.email,
      country: applicant.country,
      is_business: false,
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
      setError(caught instanceof Error ? caught.message : t("errors.generic"));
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
      setError(caught instanceof Error ? caught.message : t("errors.generic"));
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
