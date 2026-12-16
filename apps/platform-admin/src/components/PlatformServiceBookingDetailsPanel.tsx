"use client";

import React, { type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@ihp/shared";

import {
  formatPlatformAdminBookingEnum,
  getPlatformAdminServiceBookingDetail,
  getPlatformAdminServiceBookingHistory,
  PlatformServiceBookingApiError,
  type PlatformAdminServiceBookingDetail,
  type PlatformAdminServiceBookingHistoryItem,
} from "../lib/platform-service-bookings";

type PlatformServiceBookingDetailsPanelProps = {
  bookingId: string | null;
  onClearSelection: () => void;
};

/** Renders authorized Super Admin booking details without exposing meeting credentials or mutations. */
export default function PlatformServiceBookingDetailsPanel({ bookingId, onClearSelection }: PlatformServiceBookingDetailsPanelProps) {
  const detailQuery = useQuery({
    queryKey: ["platform-admin", "service-booking-detail", bookingId],
    queryFn: ({ signal }) => getPlatformAdminServiceBookingDetail(bookingId ?? "", signal),
    enabled: Boolean(bookingId),
    staleTime: 15_000,
    retry: retryRead,
  });
  const currentDetail = Boolean(bookingId && detailQuery.data?.id === bookingId);
  const historyEndpointEnabled = Boolean(currentDetail && detailQuery.data?.history === undefined);
  const historyQuery = useQuery({
    queryKey: ["platform-admin", "service-booking-history", bookingId],
    queryFn: ({ signal }) => getPlatformAdminServiceBookingHistory(bookingId ?? "", signal),
    enabled: historyEndpointEnabled,
    staleTime: 15_000,
    retry: retryRead,
  });

  if (!bookingId) return null;

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm" aria-labelledby="platform-service-booking-details-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="platform-service-booking-details-title" className="text-base font-bold text-[#06201c]">Booking details</h3>
          {currentDetail ? <p className="mt-1 break-all font-mono text-xs text-[#7f9d94]">{detailQuery.data?.reference || detailQuery.data?.id}</p> : null}
        </div>
        <button type="button" onClick={onClearSelection} className="rounded-lg border border-[#d7e5df] px-3 py-2 text-sm font-semibold text-[#31594d]">Close</button>
      </div>
      {detailQuery.isPending ? <p role="status" className="mt-4 text-sm text-[#52736a]">Loading booking details...</p> : null}
      {detailQuery.isError ? <ReadError error={detailQuery.error} fallback="Booking details could not be loaded." onRetry={() => void detailQuery.refetch()} /> : null}
      {currentDetail && detailQuery.data ? (
        <DetailContent
          booking={detailQuery.data}
          history={detailQuery.data.history ?? historyQuery.data ?? []}
          historyLoading={historyEndpointEnabled && historyQuery.isPending}
          historyError={historyEndpointEnabled ? historyQuery.error : null}
          onRetryHistory={() => void historyQuery.refetch()}
        />
      ) : null}
    </section>
  );
}

function retryRead(failureCount: number, error: unknown): boolean {
  return !(error instanceof PlatformServiceBookingApiError && [401, 403, 404, 422].includes(error.status)) && failureCount < 1;
}

function ReadError({ error, fallback, onRetry }: { error: unknown; fallback: string; onRetry: () => void }) {
  const message = error instanceof PlatformServiceBookingApiError && error.status === 404
    ? "This booking was not found."
    : error instanceof PlatformServiceBookingApiError && [401, 403].includes(error.status)
      ? "You are not authorized to view this booking."
      : fallback;
  return <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#8f3b2f]"><span>{message}</span><button type="button" onClick={onRetry} className="rounded-lg border border-[#d8a7a0] px-3 py-1.5 font-semibold">Retry</button></div>;
}

function DetailContent({ booking, history, historyLoading, historyError, onRetryHistory }: { booking: PlatformAdminServiceBookingDetail; history: PlatformAdminServiceBookingHistoryItem[]; historyLoading: boolean; historyError: unknown; onRetryHistory: () => void }) {
  return <div className="mt-4 space-y-4">
    <div className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h4 className="text-lg font-bold text-[#06201c]">{booking.service_name}</h4><p className="mt-1 text-sm text-[#52736a]">{booking.enterprise_name || booking.enterprise_id}</p><p className="mt-1 text-sm font-semibold text-[#31594d]">{formatAppointment(booking)}</p></div>
        <div className="flex flex-wrap gap-2"><Badge value={booking.status} /><Badge value={booking.stage} /><Badge value={booking.source} /></div>
      </div>
    </div>

    <div className="grid gap-3 lg:grid-cols-2">
      <DetailSection title="Customer"><DetailGrid fields={[["Name", booking.customer.name], ["Email", booking.customer.email], ["Phone", booking.customer.phone]]} /></DetailSection>
      <DetailSection title="Assigned Provider"><DetailGrid fields={[["Provider", booking.provider_name || booking.provider_id], ["Provider ID", booking.provider_id]]} /></DetailSection>
      <DetailSection title="Appointment"><DetailGrid fields={[["Starts", formatDateTime(booking.starts_at, booking.timezone)], ["Ends", formatDateTime(booking.ends_at, booking.timezone)], ["Timezone", booking.timezone], ["Duration", booking.duration_minutes === null ? null : `${booking.duration_minutes} minutes`]]} /></DetailSection>
      <DetailSection title="Delivery"><DetailGrid fields={[["Mode", formatPlatformAdminBookingEnum(booking.delivery_mode)], ["Venue", formatSafeRecord(booking.venue, ["name", "city", "state", "country"])], ["Meeting provider", formatSafeRecord(booking.meeting, ["provider"])]]} /><p className="mt-2 text-xs text-[#7f9d94]">Meeting links and credentials are intentionally hidden.</p></DetailSection>
      <DetailSection title="Payment"><DetailGrid fields={[["Amount", formatCurrency(booking.amount, booking.currency ?? undefined)], ["Payment status", formatPlatformAdminBookingEnum(booking.payment_status)], ["Refund status", booking.refund_status ? formatPlatformAdminBookingEnum(booking.refund_status) : null], ["Refund amount", booking.refund_amount === null ? null : formatCurrency(booking.refund_amount, booking.currency ?? undefined)]]} /></DetailSection>
      <DetailSection title="Cancellation"><DetailGrid fields={[["Policy summary", booking.cancellation_policy_summary], ["Policy", booking.cancellation_policy], ["Can cancel", booking.can_cancel ? "Yes" : "No"], ["Can reschedule", booking.can_reschedule ? "Yes" : "No"]]} /></DetailSection>
    </div>

    <DetailSection title="Booking history">
      {historyLoading ? <p role="status" className="text-sm text-[#52736a]">Loading booking history...</p> : null}
      {historyError ? <ReadError error={historyError} fallback="Booking history could not be loaded." onRetry={onRetryHistory} /> : null}
      {!historyLoading && !historyError && history.length === 0 ? <p className="text-sm text-[#52736a]">No booking history was returned.</p> : null}
      {!historyLoading && !historyError && history.length > 0 ? <HistoryTimeline history={history} timeZone={booking.timezone} /> : null}
    </DetailSection>

    <details className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3"><summary className="cursor-pointer text-sm font-bold text-[#31594d]">Additional information</summary><div className="mt-3"><DetailGrid fields={[["Booking ID", booking.id], ["Service ID", booking.service_id], ["Enterprise ID", booking.enterprise_id], ["Customer ID", booking.customer.user_id], ["Participants", booking.participants], ["Created", formatDateTime(booking.created_at, booking.timezone)], ["Created by", booking.created_by_role ? formatPlatformAdminBookingEnum(booking.created_by_role) : null], ["Hold expires", formatDateTime(booking.hold_expires_at, booking.timezone)], ["Notes", booking.notes], ["Allowed statuses", booking.allowed_statuses?.map(formatPlatformAdminBookingEnum).join(", ")]]} /></div></details>
  </div>;
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) { return <section className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4"><h4 className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">{title}</h4><div className="mt-3">{children}</div></section>; }
function DetailGrid({ fields }: { fields: readonly [string, string | number | null | undefined][] }) { return <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">{fields.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm text-[#06201c]">{value === null || value === undefined || value === "" ? "—" : String(value)}</dd></div>)}</dl>; }
function Badge({ value }: { value: string }) { return <span className="rounded-full bg-[#eef4ff] px-2.5 py-1 text-xs font-bold text-[#315ea8]">{formatPlatformAdminBookingEnum(value)}</span>; }
function formatSafeRecord(value: Record<string, unknown> | null, fields: readonly string[]): string | null { const values = fields.flatMap((field) => typeof value?.[field] === "string" && value[field] ? [String(value[field])] : []); return values.length > 0 ? values.join(", ") : null; }
function formatDateTime(value: string | null | undefined, timeZone: string): string | null { if (!value) return null; const date = new Date(value); if (Number.isNaN(date.getTime())) return value; try { return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone }).format(date); } catch { return value; } }
function formatAppointment(booking: PlatformAdminServiceBookingDetail): string { const start = formatDateTime(booking.starts_at, booking.timezone) ?? booking.starts_at; const end = formatDateTime(booking.ends_at, booking.timezone) ?? booking.ends_at; return `${start} – ${end}`; }
function HistoryTimeline({ history, timeZone }: { history: PlatformAdminServiceBookingHistoryItem[]; timeZone: string }) { return <ol className="space-y-2">{history.map((entry, index) => <li key={`${entry.at ?? "event"}-${index}`} className="border-l-2 border-[#b6dfce] pl-3"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><p className="text-sm font-semibold text-[#06201c]">{formatPlatformAdminBookingEnum(entry.action)}{entry.from_status || entry.to_status ? ` · ${entry.from_status ? formatPlatformAdminBookingEnum(entry.from_status) : "New"} → ${entry.to_status ? formatPlatformAdminBookingEnum(entry.to_status) : "Updated"}` : ""}</p>{entry.at ? <time className="text-xs text-[#7f9d94]">{formatDateTime(entry.at, timeZone)}</time> : null}</div>{entry.actor_name || entry.actor_role ? <p className="mt-0.5 text-xs text-[#52736a]">Actor: {entry.actor_name || entry.actor_role}</p> : null}{entry.reason ? <p className="mt-1 text-xs text-[#31594d]">{entry.reason}</p> : null}</li>)}</ol>; }
