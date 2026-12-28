"use client";

import { useEffect, useRef, useState } from "react";
import {
  loadStripe,
  type Stripe,
  type StripeElements,
  type StripePaymentElement,
} from "@stripe/stripe-js";
import { useTranslation } from "react-i18next";

interface Props {
  clientSecret: string;
  publishableKey: string | null;
  onConfirmed: (paymentIntentId: string) => Promise<void>;
}

export function StripeVerificationPayment({
  clientSecret,
  publishableKey,
  onConfirmed,
}: Props) {
  const { t } = useTranslation("physicianOnboarding");
  const { t: tShell } = useTranslation("shell");
  const mountRef = useRef<HTMLDivElement>(null);
  const [stripe, setStripe] = useState<Stripe | null>(null);
  const [elements, setElements] = useState<StripeElements | null>(null);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const configurationError = publishableKey
    ? null
    : tShell("paymentFlow.stripePublishableKeyMissing");

  useEffect(() => {
    let active = true;
    let paymentElement: StripePaymentElement | null = null;
    if (!publishableKey) return () => { active = false; };

    void loadStripe(publishableKey).then((stripeInstance) => {
      if (!active) return;
      if (!stripeInstance || !mountRef.current) {
        setLoadingError(t("errors.generic"));
        return;
      }
      const stripeElements = stripeInstance.elements({ clientSecret });
      const element = stripeElements.create("payment");
      paymentElement = element;
      element.mount(mountRef.current);
      setStripe(stripeInstance);
      setElements(stripeElements);
    }).catch(() => {
      if (active) setLoadingError(t("errors.generic"));
    });

    return () => {
      active = false;
      paymentElement?.unmount();
    };
  }, [clientSecret, publishableKey, t]);

  const submit = async () => {
    if (!stripe || !elements || submitting) return;
    setSubmitting(true);
    setLoadingError(null);
    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: new URL(
            "/onboarding/individual?provider_payment_return=1",
            window.location.origin,
          ).toString(),
        },
        redirect: "if_required",
      });
      if (result.error) {
        setLoadingError(result.error.message ?? t("errors.generic"));
        return;
      }
      if (!result.paymentIntent?.id) {
        setLoadingError(t("fee.paymentResultUnavailable"));
        return;
      }
      await onConfirmed(result.paymentIntent.id);
    } catch (error) {
      setLoadingError(
        error instanceof Error ? error.message : t("errors.generic"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {configurationError || loadingError ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {configurationError ?? loadingError}
        </p>
      ) : null}
      <div ref={mountRef} />
      <button
        type="button"
        disabled={!stripe || !elements || submitting}
        onClick={() => void submit()}
        className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
      >
        {submitting ? t("fee.paying") : t("fee.confirmPayment")}
      </button>
    </div>
  );
}
