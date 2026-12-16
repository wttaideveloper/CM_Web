"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { cancelPayment, type PaymentResponse } from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";

/** Allows cancellation only when the Payments API advertises that action. */
export default function PlatformPaymentCancelAction({ payment }: { payment: PaymentResponse }) {
  const queryClient = useQueryClient();
  const [isConfirming, setIsConfirming] = useState(false);
  const mutation = useMutation({
    mutationFn: () => cancelPayment(payment.id, platformCommerceRequest),
    onSuccess: async () => {
      setIsConfirming(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["commerce", "payments"] }),
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "payments", "detail", payment.id] }),
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "payments", "eligibility", payment.id] }),
      ]);
    },
  });

  const canCancel = payment.actions?.includes("cancel") ?? false;

  const error = mutation.error instanceof Error ? mutation.error.message : mutation.isError ? "Payment could not be cancelled." : null;

  return (
    <>
      {canCancel ? <button
        type="button"
        disabled={mutation.isPending}
        onClick={() => setIsConfirming(true)}
        className="rounded-full border border-[#f3d0cb] px-3 py-1.5 text-xs font-semibold text-[#b42318] disabled:opacity-60"
      >
        {mutation.isPending ? "Cancelling..." : "Cancel payment"}
      </button> : null}
      {canCancel ? <ConfirmationDialog
        open={isConfirming}
        title="Cancel this payment?"
        description="This asks the Payments service to cancel the payment. The service will recheck whether cancellation is still allowed."
        confirmLabel="Confirm cancellation"
        destructive
        pending={mutation.isPending}
        error={error}
        onCancel={() => setIsConfirming(false)}
        onConfirm={() => mutation.mutate()}
      /> : null}
      {mutation.isSuccess ? <p className="mt-2 text-sm text-[#167550]" role="status">Payment cancelled.</p> : null}
    </>
  );
}
