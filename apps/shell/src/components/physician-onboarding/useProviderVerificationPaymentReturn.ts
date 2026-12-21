"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
  physicianQueryKeys,
} from "@ihp/physician-onboarding/service";
import { verifyVerificationPayment } from "./provider-verification-payment";

interface ProviderPaymentReturn {
  clientData: Record<string, string> | null;
  cleanUrl: string;
}

/** Parses gateway return data and removes payment credentials from the URL. */
export function parseProviderPaymentReturn(
  url: URL,
): ProviderPaymentReturn | null {
  if (url.searchParams.get("provider_payment_return") !== "1") return null;

  const paymentIntentId = url.searchParams.get("payment_intent");
  const paypalOrderId = url.searchParams.get("token");
  let clientData: Record<string, string> | null = null;
  if (paymentIntentId) {
    clientData = { payment_intent_id: paymentIntentId };
  } else if (paypalOrderId) {
    clientData = { order_id: paypalOrderId };
  }

  for (const parameter of [
    "provider_payment_return",
    "payment_intent",
    "payment_intent_client_secret",
    "redirect_status",
    "token",
    "PayerID",
    "payer_id",
  ]) {
    url.searchParams.delete(parameter);
  }

  return {
    clientData,
    cleanUrl: `${url.pathname}${url.search}${url.hash}`,
  };
}

/** Verifies gateway redirects using the current applicant fee record, without web storage. */
export function useProviderVerificationPaymentReturn(
  paymentId: string | null | undefined,
  feeQuerySettled: boolean,
  feeQueryFailed: boolean,
) {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();
  const router = useRouter();
  const returnHandled = useRef(false);
  const pendingReturn = useRef<ProviderPaymentReturn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (returnHandled.current) return;
    if (!pendingReturn.current) {
      const result = parseProviderPaymentReturn(new URL(window.location.href));
      if (!result) return;
      pendingReturn.current = result;
      router.replace(result.cleanUrl, { scroll: false });
    }
    if (!feeQuerySettled) return;

    returnHandled.current = true;
    const result = pendingReturn.current;
    if (!result) return;
    if (feeQueryFailed) {
      void Promise.resolve().then(() => {
        setError(t("fee.paymentReturnUnavailable"));
      });
      return;
    }
    if (!paymentId || !result.clientData) {
      void Promise.resolve().then(() => {
        setError(t("fee.paymentReturnUnavailable"));
      });
      return;
    }

    let active = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    void verifyVerificationPayment(paymentId, result.clientData)
      .then(async (verification) => {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: physicianQueryKeys.myVerificationFee,
          }),
          queryClient.invalidateQueries({
            queryKey: physicianQueryKeys.myApplication,
          }),
        ]);
        if (!active) return;
        if (verification.status !== "succeeded") {
          throw new Error(
            t("fee.paymentNotCompleted", { status: verification.status }),
          );
        }
        setNotice(t("fee.paymentSuccess"));
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(
            caught instanceof Error ? caught.message : t("errors.generic"),
          );
        }
      })
      .finally(() => {
        if (active) setBusy(false);
      });

    return () => {
      active = false;
    };
  }, [feeQueryFailed, feeQuerySettled, paymentId, queryClient, router, t]);

  return { error, notice, busy };
}
