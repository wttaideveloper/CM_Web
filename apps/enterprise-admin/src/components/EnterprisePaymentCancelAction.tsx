"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { cancelPayment, type PaymentResponse } from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";
import { useTranslation } from "react-i18next";

import { assertEnterprisePaymentTenant, enterprisePaymentQueryKeys } from "@/lib/enterprise-payments";

const ENTERPRISE_COMMERCE_REQUEST = { baseUrl: "/api/enterprise-commerce" } as const;

/** Allows an Enterprise Admin to cancel a payment only when the API advertises that action. */
export default function EnterprisePaymentCancelAction({
  accountId,
  tenantId,
  enterpriseId,
  payment,
}: {
  accountId: string;
  tenantId: string;
  enterpriseId: string;
  payment: PaymentResponse;
}) {
  const { t } = useTranslation("enterpriseFinance");
  const queryClient = useQueryClient();
  const [isConfirming, setIsConfirming] = useState(false);
  const keys = enterprisePaymentQueryKeys(accountId, tenantId, enterpriseId);
  const mutation = useMutation({
    mutationFn: async () => assertEnterprisePaymentTenant(
      await cancelPayment(payment.id, ENTERPRISE_COMMERCE_REQUEST),
      tenantId,
    ),
    onSuccess: async () => {
      setIsConfirming(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["enterprise-commerce", accountId, tenantId, enterpriseId, "payments"] }),
        queryClient.invalidateQueries({ queryKey: keys.detail(payment.id) }),
        queryClient.invalidateQueries({ queryKey: keys.history(payment.id) }),
      ]);
    },
  });
  const error = mutation.error instanceof Error ? mutation.error.message : mutation.isError ? t("cancelPaymentError") : null;

  if (!payment.actions?.includes("cancel")) return null;

  return (
    <>
      {payment.actions?.includes("cancel") ? <button
        type="button"
        disabled={mutation.isPending}
        onClick={() => setIsConfirming(true)}
        className="rounded-full border border-[#f3d0cb] px-4 py-2 text-sm font-semibold text-[#b42318] disabled:opacity-60"
      >
        {mutation.isPending ? t("cancellingPayment") : t("cancelPayment")}
      </button> : null}
      {payment.actions?.includes("cancel") ? <ConfirmationDialog
        open={isConfirming}
        title={t("cancelPaymentTitle")}
        description={t("cancelPaymentDescription")}
        confirmLabel={t("confirmPaymentCancellation")}
        destructive
        pending={mutation.isPending}
        error={error}
        onCancel={() => setIsConfirming(false)}
        onConfirm={() => mutation.mutate()}
      /> : null}
      {mutation.isSuccess ? <p className="mt-2 text-sm text-[#167550]" role="status">{t("paymentCancelled")}</p> : null}
    </>
  );
}
