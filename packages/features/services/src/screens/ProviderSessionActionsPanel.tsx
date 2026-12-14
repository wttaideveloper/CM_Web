"use client";

import React, { useMemo, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  getServiceBookingAttendanceStatuses,
  formatServiceBookingEnum,
} from "../service-booking-management";
import type { ServiceBookingDetail } from "../service-booking.models";
import {
  serviceBookingStatusErrorMessage,
  updateServiceBookingStatus,
} from "../service-booking.service";
import { providerServiceCopy } from "../provider-service-copy.en";

type AttendanceStatus = "in_progress" | "completed" | "no_show";

/** Shows only backend-authorized Provider attendance actions for the selected booking. */
export default function ProviderSessionActionsPanel({
  booking,
}: {
  booking: Pick<ServiceBookingDetail, "id" | "status" | "allowed_statuses">;
}) {
  const copy = providerServiceCopy.experience.bookings.actions;
  const queryClient = useQueryClient();
  const [confirmationStatus, setConfirmationStatus] = useState<AttendanceStatus | null>(null);

  const attendanceStatuses = useMemo(
    () => getServiceBookingAttendanceStatuses(booking.status, booking.allowed_statuses),
    [booking.allowed_statuses, booking.status],
  ) as AttendanceStatus[];

  const mutation = useMutation({
    mutationFn: ({ status }: { status: AttendanceStatus }) => updateServiceBookingStatus(booking.id, {
      status,
      ...(status === "in_progress" ? { reason: "Session started" } : {}),
    }),
    retry: false,
    onSuccess: async () => {
      setConfirmationStatus(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-detail", booking.id] }),
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-history", booking.id] }),
        queryClient.invalidateQueries({ queryKey: ["provider-assigned-service-bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["provider-service-booking-calendar"] }),
        queryClient.invalidateQueries({ queryKey: ["unified-calendar", "provider"] }),
      ]);
    },
  });

  if (["completed", "cancelled", "no_show", "expired"].includes(booking.status) || attendanceStatuses.length === 0) return null;

  const actionLabel = (status: AttendanceStatus) => {
    if (status === "in_progress") return copy.start;
    if (status === "completed") return copy.complete;
    return copy.noShow;
  };

  const submit = (status: AttendanceStatus) => {
    if (mutation.isPending || !attendanceStatuses.includes(status)) return;
    if (status === "completed" || status === "no_show") {
      setConfirmationStatus(status);
      return;
    }
    mutation.mutate({ status });
  };

  return (
    <section className="rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] p-3" aria-labelledby="provider-session-actions-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="provider-session-actions-title" className="text-sm font-bold text-[#06201c]">{copy.title}</h3>
        <span className="text-xs font-semibold text-[#52736a]">{formatServiceBookingEnum(booking.status)}</span>
      </div>
      <p className="mt-1 text-xs text-[#52736a]">{copy.description}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {attendanceStatuses.map((status) => (
          <button
            key={status}
            type="button"
            disabled={mutation.isPending}
            onClick={() => submit(status)}
            className="h-8 rounded-full border border-[#b8d8cc] px-3 text-xs font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {actionLabel(status)}
          </button>
        ))}
      </div>
      {mutation.isPending ? <p className="mt-2 text-xs text-[#52736a]" role="status">{copy.updating}</p> : null}
      {mutation.isError ? <p className="mt-2 text-xs font-semibold text-[#a33a32]" role="alert">{serviceBookingStatusErrorMessage(mutation.error)}</p> : null}
      {mutation.isSuccess ? <p className="mt-2 text-xs font-semibold text-[#1f6a58]" role="status">{copy.updated}</p> : null}
      {confirmationStatus ? (
        <div className="mt-3 rounded-lg border border-[#f0dfb2] bg-[#fffaf0] p-3" role="dialog" aria-labelledby="provider-session-confirm-title">
          <p id="provider-session-confirm-title" className="text-sm font-bold text-[#805900]">{copy.confirmTitle}: {actionLabel(confirmationStatus)}</p>
          <p className="mt-1 text-xs text-[#805900]">{copy.confirmDescription}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ status: confirmationStatus })} className="h-8 rounded-full bg-[#1f6a58] px-3 text-xs font-bold text-white disabled:opacity-50">{copy.confirm}</button>
            <button type="button" disabled={mutation.isPending} onClick={() => setConfirmationStatus(null)} className="h-8 rounded-full border border-[#d7e5df] px-3 text-xs font-semibold text-[#52736a] disabled:opacity-50">{copy.dismiss}</button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
