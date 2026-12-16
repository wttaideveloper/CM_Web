"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { commercePost } from "@ihp/commerce";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";

/** Triggers a settlement transfer via billing endpoint. */
export function SettlementTransferButton({ settlementId, onDone }: { settlementId: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => commercePost<unknown, Record<string, never>>(`/billing/settlements/${settlementId}/transfer`, {}, platformCommerceRequest),
    onSuccess: async () => {
      setMessage("Transfer triggered.");
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "settlements"] });
      onDone();
    },
  });
  return (
    <div className="flex items-center gap-2">
      <button type="button" disabled={mutation.isPending} onClick={() => { setMessage(null); mutation.mutate(); }} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-60">{mutation.isPending ? "Transferring..." : "Trigger Transfer"}</button>
      {message ? <span className="text-xs text-[#167550]" role="status">{message}</span> : null}
      {mutation.isError ? <span className="text-xs text-[#b42318]" role="alert">{mutation.error instanceof Error ? mutation.error.message : "Transfer failed."}</span> : null}
    </div>
  );
}
