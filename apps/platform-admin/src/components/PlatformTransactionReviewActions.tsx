"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { reviewPayment, type PaymentResponse } from "@ihp/commerce";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import { ConfirmationDialog } from "@ihp/ui";

/** Provides review decisions only when the payment API advertises the action. */
export function PaymentReviewActions({ payment }: { payment: PaymentResponse }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<"approve" | "reject" | null>(null);
  const mutation = useMutation({
    mutationFn: (action: "approve" | "reject") =>
      reviewPayment(payment.id, { action, note: note.trim() }, platformCommerceRequest),
    onSuccess: async (_data, action) => {
      setConfirmation(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["commerce", "payments"] }),
        queryClient.invalidateQueries({ queryKey: ["platform-commerce", "payments", "detail", payment.id] }),
      ]);
      setNote("");
      setStatus(action === "approve" ? "Payment approved." : "Payment rejected.");
    },
  });

  return (
    <section className="mt-4 border-t border-[#d7e5df] pt-4" aria-labelledby="payment-review-title">
      <h3 id="payment-review-title" className="text-sm font-bold uppercase tracking-wide text-[#52736a]">Payment review</h3>
      <p className="mt-1 text-sm text-[#52736a]">Enter an internal note before approving or rejecting this payment.</p>
      <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Internal note (required)" className="mt-2 w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-sm" rows={2} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={mutation.isPending || !note.trim()} onClick={() => setConfirmation("approve")} className="rounded-full bg-[#167550] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{mutation.isPending && mutation.variables === "approve" ? "Approving..." : "Approve"}</button>
        <button type="button" disabled={mutation.isPending || !note.trim()} onClick={() => setConfirmation("reject")} className="rounded-full bg-[#b42318] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{mutation.isPending && mutation.variables === "reject" ? "Rejecting..." : "Reject"}</button>
      </div>
      {status ? <p className="mt-2 text-sm font-medium text-[#167550]" role="status">{status}</p> : null}
      {mutation.isError ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{mutation.error instanceof Error ? mutation.error.message : "Review failed. Try again."}</p> : null}
      <ConfirmationDialog
        open={confirmation !== null}
        title={confirmation === "approve" ? "Approve this payment?" : "Reject this payment?"}
        description={`This changes the payment review status. Internal review note: "${note.trim()}".`}
        confirmLabel={confirmation === "approve" ? "Confirm approval" : "Confirm rejection"}
        destructive={confirmation === "reject"}
        pending={mutation.isPending}
        error={mutation.isError ? mutation.error instanceof Error ? mutation.error.message : "Review failed. Try again." : null}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          if (confirmation) mutation.mutate(confirmation);
        }}
      />
    </section>
  );
}
