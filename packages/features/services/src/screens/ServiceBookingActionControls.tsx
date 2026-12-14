"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React from "react";
import { useMemo, useState } from "react";

import {
  formatServiceBookingEnum,
  getServiceBookingAttendanceStatuses,
  getServiceBookingAllowedNextStatuses,
  getServiceBookingApprovalState,
  isValidServiceBookingCancellationReason,
  isServiceBookingLegacyApprovalRecord,
} from "../service-booking-management";
import {
  getServiceBookingDetail,
  serviceBookingStatusErrorMessage,
  ServiceBookingApiError,
  updateServiceBookingStatus,
} from "../service-booking.service";
import { serviceBookingCopy } from "../service-booking-copy.en";

type ServiceBookingActionControlsProps = {
  bookingId: string | null;
  onReviewCancellation?: () => void;
  enabled?: boolean;
};

type ConfirmationMode = "generic" | null;
type StatusMutationVariables = { status: string; reason?: string };

/** Enterprise Admin status controls that never expose the retired initial approval workflow. */
export function ServiceBookingActionControls({ bookingId, onReviewCancellation, enabled = true }: ServiceBookingActionControlsProps) {
  const queryClient = useQueryClient();
  const [targetStatus, setTargetStatus] = useState("");
  const [confirmationMode, setConfirmationMode] = useState<ConfirmationMode>(null);
  const [reason, setReason] = useState("");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ["enterprise-service-booking-detail", bookingId],
    queryFn: ({ signal }) => getServiceBookingDetail(bookingId ?? "", signal),
    enabled: Boolean(enabled && bookingId),
    staleTime: 15_000,
    retry: (failureCount, error) =>
      !(error instanceof ServiceBookingApiError && [401, 403, 404, 422].includes(error.status)) && failureCount < 1,
  });

  const approvalState = useMemo(
    () => detailQuery.data ? getServiceBookingApprovalState(detailQuery.data) : null,
    [detailQuery.data],
  );

  const allowedStatuses = useMemo(() => {
    const detail = detailQuery.data;
    if (!detail) return [];

    if (detail.status === "pending" || detail.status === "pending_approval") return [];
    return getServiceBookingAllowedNextStatuses(detail.status, detail.allowed_statuses)
      .filter((status) => status !== "cancelled" || detail.can_cancel);
  }, [detailQuery.data]);

  const activeTargetStatus = allowedStatuses.includes(targetStatus) ? targetStatus : "";
  const canReviewCancellation = detailQuery.data?.status === "cancellation_requested"
    && detailQuery.data.cancellation.request_status !== undefined
    && detailQuery.data.cancellation.request_status === "pending";
  const attendanceStatuses = useMemo(
    () => detailQuery.data ? getServiceBookingAttendanceStatuses(detailQuery.data.status, detailQuery.data.allowed_statuses) : [],
    [detailQuery.data],
  );
  const otherAllowedStatuses = allowedStatuses.filter((status) => !attendanceStatuses.includes(status));
  const genericReasonSupported = activeTargetStatus === "cancelled" || activeTargetStatus === "cancellation_requested";
  const cancellationReasonRequired = activeTargetStatus === "cancelled";
  const cancellationReasonInvalid = cancellationReasonRequired && !isValidServiceBookingCancellationReason(reason);
  const mutation = useMutation({
    mutationFn: (variables?: StatusMutationVariables) => {
      const status = variables?.status ?? activeTargetStatus;
      const reasonSupported = status === "cancelled" || status === "cancellation_requested";
      return updateServiceBookingStatus(bookingId ?? "", {
        status,
        ...(reasonSupported && variables?.reason?.trim() ? { reason: variables.reason.trim() } : {}),
      });
    },
    retry: false,
    onSuccess: (booking) => {
      setConfirmationMode(null);
      setTargetStatus("");
      setReason("");
      setSuccessMessage(`Booking status updated to ${formatServiceBookingEnum(booking.status)}.`);
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-detail", bookingId] }),
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-history", bookingId] }),
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-cancellation-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["service-booking-slots"] }),
        queryClient.invalidateQueries({ queryKey: ["service-booking-settings"] }),
      ]);
    },
    onError: () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-detail", bookingId] }),
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-history", bookingId] }),
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-bookings"] }),
      ]);
    },
  });

  const openGenericConfirmation = () => {
    setSuccessMessage(null);
    setConfirmationMode("generic");
  };

  const confirmStatus = () => {
    if (cancellationReasonInvalid) {
      return;
    }

    if (!activeTargetStatus) return;
    mutation.mutate({
      status: activeTargetStatus,
      ...(genericReasonSupported && reason.trim() ? { reason: reason.trim() } : {}),
    });
  };

  const startAttendanceAction = (status: string) => {
    if (mutation.isPending || !attendanceStatuses.includes(status)) return;
    setSuccessMessage(null);
    setTargetStatus(status);
    if (status === "completed" || status === "no_show") {
      setConfirmationMode("generic");
      return;
    }
    mutation.mutate({ status });
  };

  if (!bookingId) {
    return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm" aria-labelledby="service-booking-actions-title"><h3 id="service-booking-actions-title" className="text-base font-bold text-[#06201c]">{serviceBookingCopy.actionsTitle}</h3><p className="mt-2 text-sm text-[#52736a]">{serviceBookingCopy.selectDetails}</p></section>;
  }

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm" aria-labelledby="service-booking-actions-title">
      <h3 id="service-booking-actions-title" className="text-base font-bold text-[#06201c]">{serviceBookingCopy.actionsTitle}</h3>
      {detailQuery.isPending ? <p role="status" className="mt-2 text-sm text-[#52736a]">{serviceBookingCopy.detailLoading}</p> : null}
      {detailQuery.isError ? <p role="alert" className="mt-2 text-sm text-[#8f3b2f]">{serviceBookingCopy.actionsError}</p> : null}
      {detailQuery.data ? (
        <>
          <p className="mt-2 text-sm text-[#52736a]">Current status: <span className="font-semibold text-[#06201c]">{formatServiceBookingEnum(detailQuery.data.status)}</span></p>
          {detailQuery.data.can_cancel === false && detailQuery.data.cancel_blocked_reason ? (
            <p role="status" className="mt-2 text-sm text-[#8f3b2f]">
              {serviceBookingCopy.cancellationUnavailable.replace("{{reason}}", detailQuery.data.cancel_blocked_reason)}
            </p>
          ) : null}
          {approvalState === "awaiting_payment" ? (
            <div className="mt-4 rounded-xl border border-[#f0dfad] bg-[#fffaf0] p-4 text-sm text-[#805900]">
              <p className="font-bold">{serviceBookingCopy.awaitingPayment}</p>
              <p className="mt-1">{serviceBookingCopy.paymentManagedByBackend}</p>
            </div>
          ) : null}
          {detailQuery.data && isServiceBookingLegacyApprovalRecord(detailQuery.data) ? (
            <div className="mt-4 rounded-xl border border-[#e8d9a8] bg-[#fffaf0] p-4 text-sm text-[#805900]">
              <p className="font-bold">Legacy Pending Approval</p>
              <p className="mt-1">{serviceBookingCopy.legacyApprovalReadOnly}</p>
            </div>
          ) : null}
          {attendanceStatuses.length > 0 ? (
            <div className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4">
              <h4 className="text-sm font-bold text-[#06201c]">{serviceBookingCopy.attendanceTitle}</h4>
              <div className="mt-3 flex flex-wrap gap-2">
                {attendanceStatuses.map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => startAttendanceAction(status)}
                    disabled={mutation.isPending}
                    className="h-10 rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {status === "in_progress" ? serviceBookingCopy.startSession : status === "completed" ? serviceBookingCopy.markCompleted : serviceBookingCopy.markNoShow}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {otherAllowedStatuses.length > 0 ? (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="block min-w-0 flex-1">
                <span className="text-sm font-bold text-[#06201c]">{serviceBookingCopy.nextStatus}</span>
                <select
                  value={activeTargetStatus}
                  onChange={(event) => { setSuccessMessage(null); setTargetStatus(event.target.value); }}
                  disabled={mutation.isPending}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#06201c] outline-none focus:border-[#1f6a58] disabled:opacity-60"
                >
                  <option value="">{serviceBookingCopy.chooseStatus}</option>
                  {otherAllowedStatuses.map((status) => <option key={status} value={status}>{formatServiceBookingEnum(status)}</option>)}
                </select>
              </label>
              <button type="button" disabled={!activeTargetStatus || mutation.isPending} onClick={openGenericConfirmation} className="h-10 rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{serviceBookingCopy.updateStatus}</button>
            </div>
          ) : attendanceStatuses.length === 0 && otherAllowedStatuses.length === 0 ? (
            <p className="mt-4 text-sm text-[#52736a]">
              {detailQuery.data.status === "cancelled" ? serviceBookingCopy.cancelledActionsUnavailable : serviceBookingCopy.noAllowedStatuses}
            </p>
          ) : null}
        </>
      ) : null}
      {mutation.isError ? <p role="alert" className="mt-3 text-sm font-semibold text-[#8f3b2f]">{serviceBookingStatusErrorMessage(mutation.error)}</p> : null}
      {successMessage ? <p role="status" className="mt-3 text-sm font-semibold text-[#1f6a58]">{successMessage}</p> : null}

      {canReviewCancellation && onReviewCancellation ? (
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={onReviewCancellation} className="inline-flex h-10 items-center rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">{serviceBookingCopy.reviewCancellation}</button>
          <p className="basis-full text-xs text-[#7f9d94]">{serviceBookingCopy.cancellationActionsPending}</p>
        </div>
      ) : null}

      {confirmationMode === "generic" && activeTargetStatus ? (
        <div className="mt-4 rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] p-4" role="dialog" aria-modal="false" aria-labelledby="service-booking-status-confirm-title">
          <h4 id="service-booking-status-confirm-title" className="text-sm font-bold text-[#06201c]">
            {serviceBookingCopy.confirmStatusTitle}
          </h4>
          <p className="mt-1 text-sm text-[#52736a]">
            {serviceBookingCopy.confirmStatusDescription.replace("{{status}}", formatServiceBookingEnum(activeTargetStatus))}
          </p>
          {genericReasonSupported ? (
            <label className="mt-3 block text-sm font-semibold text-[#06201c]">
              {cancellationReasonRequired ? serviceBookingCopy.cancellationReason : serviceBookingCopy.statusReason}
              {cancellationReasonRequired ? <span className="font-normal text-[#8f3b2f]"> *</span> : <span className="font-normal text-[#52736a]"> ({serviceBookingCopy.optional})</span>}
              <textarea aria-label={cancellationReasonRequired ? serviceBookingCopy.cancellationReason : serviceBookingCopy.statusReason} value={reason} onChange={(event) => setReason(event.target.value)} disabled={mutation.isPending} rows={3} className="mt-1 w-full rounded-xl border border-[#d7e5df] p-3 font-normal outline-none focus:border-[#1f6a58] disabled:opacity-60" />
              {cancellationReasonInvalid ? <span role="alert" className="mt-1 block text-xs font-normal text-[#8f3b2f]">{serviceBookingCopy.cancellationReasonRequired}</span> : null}
            </label>
          ) : null}
          <div className="mt-4 flex justify-end gap-3">
            <button type="button" onClick={() => setConfirmationMode(null)} disabled={mutation.isPending} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#52736a] disabled:opacity-60">{serviceBookingCopy.cancel}</button>
            <button type="button" onClick={confirmStatus} disabled={mutation.isPending || cancellationReasonInvalid} className="h-10 rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white disabled:opacity-60">{mutation.isPending ? serviceBookingCopy.updatingStatus : serviceBookingCopy.confirmStatus}</button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
