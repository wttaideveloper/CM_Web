"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useEffect, useRef, type ReactNode, type Ref } from "react";
import { formatCurrency } from "@ihp/shared";
import { usePathname, useSearchParams } from "next/navigation";

import { formatServiceBookingAppointment, formatServiceBookingEnum } from "../service-booking-management";
import {
  type ServiceBookingDetail,
  type ServiceBookingHistoryItem,
  getServiceBookingDetail,
  getServiceBookingHistory,
  getServiceBookingMeeting,
  generateServiceBookingMeeting,
  ServiceBookingApiError,
  serviceBookingMeetingGenerationErrorMessage,
} from "../service-booking.service";
import { getServiceBookingMeetingGenerationAction, type ServiceBookingMeetingGenerationAction } from "../service-booking-meeting.models";
import { serviceBookingCopy } from "../service-booking-copy.en";
import { ServiceBookingReschedulingPanel } from "./ServiceBookingReschedulingPanel";

type ServiceBookingDetailsPanelProps = {
  bookingId: string | null;
  onClearSelection: () => void;
  enabled?: boolean;
  sectionRef?: Ref<HTMLElement>;
  autoScrollToDetails?: boolean;
  /** Provider surfaces use the viewer's browser-local timezone; Enterprise keeps its existing display. */
  displayTimeZone?: string | null;
  variant?: "enterprise" | "provider";
  renderProviderActions?: (booking: ServiceBookingDetail) => ReactNode;
};

const VENUE_FIELDS = ["name", "line1", "line2", "city", "state", "postal_code", "country", "lat", "lng", "phone", "instructions"] as const;
const MEETING_FIELDS = ["provider", "joins_at", "status", "link_source", "available", "url", "passcode", "instructions", "last_error", "attempts", "needs_attention"] as const;
const BOOKING_MEETING_FIELDS = ["virtual", "provider", "provider_label", "status", "link_source", "meeting_link", "passcode", "instructions", "auto_generate", "shared_with_slot", "connection_status", "last_error", "attempts", "needs_attention", "generated_at", "manual_fallback"] as const;

/** Loads and renders one read-only Enterprise Service Booking detail and its history. */
export function ServiceBookingDetailsPanel({ bookingId, onClearSelection, enabled = true, sectionRef, autoScrollToDetails = false, displayTimeZone, variant = "enterprise", renderProviderActions }: ServiceBookingDetailsPanelProps) {
  const detailsElementRef = useRef<HTMLElement | null>(null);
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const detailQuery = useQuery({
    queryKey: ["enterprise-service-booking-detail", bookingId],
    queryFn: ({ signal }) => getServiceBookingDetail(bookingId ?? "", signal),
    enabled: Boolean(enabled && bookingId),
    staleTime: 15_000,
    retry: retryRead,
  });

  const isCurrentDetail = Boolean(bookingId && detailQuery.data?.id === bookingId);
  const meetingQueryEnabled = Boolean(enabled && isCurrentDetail && detailQuery.data && (detailQuery.data.delivery_mode === "virtual" || detailQuery.data.delivery_mode === "hybrid"));
  const meetingQuery = useQuery({
    queryKey: ["service-booking-meeting", bookingId],
    queryFn: ({ signal }) => getServiceBookingMeeting(bookingId ?? "", signal),
    enabled: meetingQueryEnabled,
    staleTime: 15_000,
    retry: retryRead,
  });
  const historyEndpointEnabled = Boolean(enabled && isCurrentDetail && detailQuery.data?.history === undefined);
  const historyQuery = useQuery({
    queryKey: ["enterprise-service-booking-history", bookingId],
    queryFn: ({ signal }) => getServiceBookingHistory(bookingId ?? "", signal),
    enabled: historyEndpointEnabled,
    staleTime: 15_000,
    retry: retryRead,
  });
  const meetingGenerationMutation = useMutation({
    mutationFn: ({ id }: { id: string }) => generateServiceBookingMeeting(id),
    retry: false,
    onSettled: async (_meeting, _error, variables) => {
      if (!variables) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-detail", variables.id] }),
        queryClient.invalidateQueries({ queryKey: ["service-booking-meeting", variables.id] }),
      ]);
    },
  });

  useEffect(() => {
    if (!autoScrollToDetails || !bookingId || (!isCurrentDetail && !detailQuery.isError)) return;
    const frameId = window.requestAnimationFrame(() => {
      const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
      detailsElementRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [autoScrollToDetails, bookingId, detailQuery.isError, isCurrentDetail]);

  const setDetailsRef = (element: HTMLElement | null) => {
    detailsElementRef.current = element;
    if (typeof sectionRef === "function") sectionRef(element);
    else if (sectionRef) sectionRef.current = element;
  };
  const isCurrentBookingRoute = pathname === "/admin/services/bookings" && searchParams.get("booking_id") === bookingId;

  return (
    <section ref={setDetailsRef} id="service-booking-details" className="scroll-mt-24 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="service-booking-details-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="service-booking-details-title" className="text-base font-bold text-[#06201c]">{serviceBookingCopy.detailsTitle}</h3>
          {bookingId && variant === "enterprise" ? <p className="mt-1 break-all font-mono text-xs text-[#52736a]">{bookingId}</p> : null}
        </div>
        {bookingId ? <button type="button" onClick={onClearSelection} className="rounded-lg border border-[#d7e5df] px-3 py-2 text-sm font-semibold text-[#31594d]">{serviceBookingCopy.closeDetails}</button> : null}
      </div>

      {!bookingId ? <p className="mt-2 text-sm text-[#52736a]">{serviceBookingCopy.selectDetails}</p> : null}
      {bookingId && detailQuery.isPending ? <p role="status" className="mt-4 text-sm text-[#52736a]">{serviceBookingCopy.detailLoading}</p> : null}
      {bookingId && detailQuery.isError ? <ReadError error={detailQuery.error} fallback={serviceBookingCopy.detailError} onRetry={() => void detailQuery.refetch()} /> : null}
      {detailQuery.data && isCurrentDetail ? (
        <BookingDetailsContent
          booking={detailQuery.data}
          meeting={meetingQuery.data ?? detailQuery.data.meeting}
          meetingLoading={meetingQueryEnabled && meetingQuery.isPending}
          meetingError={meetingQueryEnabled ? meetingQuery.error : null}
          onRefreshMeeting={() => void meetingQuery.refetch()}
          meetingGenerationAction={variant === "enterprise" ? getServiceBookingMeetingGenerationAction(meetingQuery.data ?? detailQuery.data.meeting) : null}
          meetingGenerationPending={meetingGenerationMutation.isPending}
          meetingGenerationError={meetingGenerationMutation.error}
          onGenerateMeeting={() => {
            if (!meetingGenerationMutation.isPending && bookingId && variant === "enterprise") meetingGenerationMutation.mutate({ id: bookingId });
          }}
          history={detailQuery.data.history ?? historyQuery.data ?? []}
          historyLoading={historyEndpointEnabled && historyQuery.isPending}
          historyError={historyEndpointEnabled ? historyQuery.error : null}
          onRetryHistory={() => void historyQuery.refetch()}
          displayTimeZone={displayTimeZone}
          variant={variant}
          showBookingNavigation={!isCurrentBookingRoute}
          reschedulingEnabled={Boolean(enabled && variant === "enterprise")}
          renderProviderActions={renderProviderActions}
        />
      ) : null}
    </section>
  );
}

function retryRead(failureCount: number, error: unknown): boolean {
  return !(error instanceof ServiceBookingApiError && [401, 403, 404, 422].includes(error.status)) && failureCount < 1;
}

function ReadError({ error, fallback, onRetry }: { error: unknown; fallback: string; onRetry: () => void }) {
  const message = error instanceof ServiceBookingApiError && error.status === 404
    ? serviceBookingCopy.bookingNotFound
    : error instanceof ServiceBookingApiError && [401, 403].includes(error.status)
      ? serviceBookingCopy.detailAccessDenied
      : fallback;

  return (
    <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#8f3b2f]">
      <span>{message}</span>
      <button type="button" onClick={onRetry} className="rounded-lg border border-[#d8a7a0] px-3 py-1.5 font-semibold">{serviceBookingCopy.retry}</button>
    </div>
  );
}

function BookingDetailsContent({
  booking,
  meeting,
  meetingLoading,
  meetingError,
  onRefreshMeeting,
  meetingGenerationAction,
  meetingGenerationPending,
  meetingGenerationError,
  onGenerateMeeting,
  history,
  historyLoading,
  historyError,
  onRetryHistory,
  displayTimeZone,
  variant,
  showBookingNavigation,
  reschedulingEnabled,
  renderProviderActions,
}: {
  booking: ServiceBookingDetail;
  meeting: Record<string, unknown> | null;
  meetingLoading: boolean;
  meetingError: unknown;
  onRefreshMeeting: () => void;
  meetingGenerationAction: ServiceBookingMeetingGenerationAction | null;
  meetingGenerationPending: boolean;
  meetingGenerationError: unknown;
  onGenerateMeeting: () => void;
  history: ServiceBookingHistoryItem[];
  historyLoading: boolean;
  historyError: unknown;
  onRetryHistory: () => void;
  displayTimeZone?: string | null;
  variant: "enterprise" | "provider";
  showBookingNavigation: boolean;
  reschedulingEnabled: boolean;
  renderProviderActions?: (booking: ServiceBookingDetail) => ReactNode;
}) {
  if (variant === "provider") {
    return <ProviderBookingDetailsContent booking={booking} meeting={meeting} meetingLoading={meetingLoading} meetingError={meetingError} onRefreshMeeting={onRefreshMeeting} meetingGenerationAction={null} meetingGenerationPending={false} meetingGenerationError={null} onGenerateMeeting={() => undefined} history={history} historyLoading={historyLoading} historyError={historyError} onRetryHistory={onRetryHistory} displayTimeZone={displayTimeZone} showBookingNavigation={showBookingNavigation} renderProviderActions={renderProviderActions} />;
  }

  return (
    <div className="mt-4 space-y-5">
      <DetailSection title={serviceBookingCopy.section.activity}>
        {historyLoading ? <p role="status" className="text-sm text-[#52736a]">{serviceBookingCopy.historyLoading}</p> : null}
        {historyError ? <ReadError error={historyError} fallback={serviceBookingCopy.historyError} onRetry={onRetryHistory} /> : null}
        {!historyLoading && !historyError && history.length === 0 ? <p className="text-sm text-[#52736a]">{serviceBookingCopy.noHistory}</p> : null}
        {!historyLoading && !historyError && history.length > 0 ? <HistoryList history={history} timeZone={displayTimeZone === undefined ? booking.timezone : displayTimeZone} /> : null}
      </DetailSection>

      <DetailSection title={serviceBookingCopy.section.appointment}>
        <DetailGrid fields={[
          ["Status", formatServiceBookingEnum(booking.status)],
          ["Appointment", formatServiceBookingAppointment(booking.starts_at, booking.ends_at, booking.timezone, displayTimeZone)],
          ["Created", formatDateTime(booking.created_at)],
          ["Starts", formatDateTime(booking.starts_at, displayTimeZone === undefined ? booking.timezone : displayTimeZone)],
          ["Ends", formatDateTime(booking.ends_at, displayTimeZone === undefined ? booking.timezone : displayTimeZone)],
          ["Duration", `${booking.duration_minutes} minutes`],
          ["Timezone", booking.timezone],
          ["Hold expires", formatDateTime(booking.hold_expires_at)],
          ["Notes", booking.notes],
        ]} />
      </DetailSection>

      <DetailSection title={serviceBookingCopy.section.customer}>
        <DetailGrid fields={[
          ["Name", booking.customer.name],
          ["Email", booking.customer.email],
          ["Phone", booking.customer.phone],
          ["User ID", booking.customer.user_id || serviceBookingCopy.noLinkedCustomerAccount],
        ]} />
      </DetailSection>

      <DetailSection title={serviceBookingCopy.section.service}>
        <DetailsNavigation booking={booking} showBookingNavigation={showBookingNavigation} />
        <DetailGrid fields={[["Service", booking.service_name], ["Service ID", booking.service_id], ["Enterprise", booking.enterprise_name || booking.enterprise_id]]} />
      </DetailSection>

      <DetailSection title={serviceBookingCopy.section.provider}>
        <DetailGrid fields={[["Provider", booking.provider_name], ["Provider ID", booking.provider_id]]} />
      </DetailSection>

      <DetailSection title={serviceBookingCopy.section.delivery}>
        <p className="mb-3 text-sm font-semibold text-[#06201c]">{formatServiceBookingEnum(booking.delivery_mode)}</p>
        {booking.delivery_mode === "in_person" || booking.delivery_mode === "hybrid" ? <RecordFields value={booking.venue} fields={VENUE_FIELDS} emptyLabel={serviceBookingCopy.noVenueDetails} /> : null}
        {booking.delivery_mode === "virtual" || booking.delivery_mode === "hybrid" ? <MeetingDetails value={meeting} loading={meetingLoading} error={meetingError} onRefresh={onRefreshMeeting} generationAction={meetingGenerationAction} generationPending={meetingGenerationPending} generationError={meetingGenerationError} onGenerate={onGenerateMeeting} /> : null}
        <DetailGrid className="mt-3" fields={[["Can join", booking.can_join ? serviceBookingCopy.yes : serviceBookingCopy.no], ["Join restriction", booking.join_blocked_reason]]} />
      </DetailSection>

      <DetailSection title={serviceBookingCopy.section.capacity}>
        <DetailGrid fields={[["Participants", String(booking.participants)]]} />
      </DetailSection>

      <DetailSection title={serviceBookingCopy.section.payment}>
        <DetailGrid fields={[["Amount", String(booking.amount)], ["Currency", booking.currency], ["Payment status", formatServiceBookingEnum(booking.payment_status)], ["Payment ID", booking.payment_id]]} />
      </DetailSection>

      <DetailSection title={serviceBookingCopy.section.cancellation}>
        <DetailGrid fields={[
          ["Can cancel", booking.can_cancel ? serviceBookingCopy.yes : serviceBookingCopy.no],
          ["Cancel mode", booking.cancel_mode ? formatServiceBookingEnum(booking.cancel_mode) : null],
          ["Restriction", booking.cancel_blocked_reason],
          ["Policy summary", booking.cancellation_policy_summary],
          ["Policy", booking.cancellation_policy],
        ]} />
      </DetailSection>

      <CancellationDetails booking={booking} history={history} />

      <DetailSection title={serviceBookingCopy.section.status}>
        <DetailGrid fields={[
          ["Booking reference", booking.reference],
          ["Source", booking.source ? formatServiceBookingEnum(booking.source) : null],
          ["Booking status", formatServiceBookingEnum(booking.status)],
          ["Stage", booking.stage ? formatServiceBookingEnum(booking.stage) : null],
          ["Payment status", formatServiceBookingEnum(booking.payment_status)],
          ["Refund status", booking.refund_status ? formatServiceBookingEnum(booking.refund_status) : null],
          ["Allowed statuses", booking.allowed_statuses?.map(formatServiceBookingEnum).join(", ")],
          ["Created by", booking.created_by_role ? formatServiceBookingEnum(booking.created_by_role) : null],
          ["Can reschedule", booking.can_reschedule ? serviceBookingCopy.yes : serviceBookingCopy.no],
          ["Can check in", booking.can_check_in ? serviceBookingCopy.yes : serviceBookingCopy.no],
        ]} />
      </DetailSection>

      <ServiceBookingReschedulingPanel booking={booking} enabled={reschedulingEnabled} />

    </div>
  );
}

function CancellationDetails({ booking, history }: { booking: ServiceBookingDetail; history: ServiceBookingHistoryItem[] }) {
  const cancellation = booking.cancellation;
  const cancellationHistory = [...history].reverse().find((entry) => entry.action === "cancelled");
  const hasCancellationDetails = booking.status === "cancelled" || Object.keys(cancellation).length > 0;
  if (!hasCancellationDetails) return null;

  const cancelledByRole = readCancellationString(cancellation, "cancelled_by_role");
  const cancelledBy = readCancellationString(cancellation, "cancelled_by");
  const actorName = cancellationHistory?.actor_name;
  const actor = formatCancellationActor(cancelledByRole, actorName || cancelledBy);
  const cancelledAt = readCancellationString(cancellation, "cancelled_at") ?? cancellationHistory?.at ?? null;
  const reason = readCancellationString(cancellation, "reason") ?? cancellationHistory?.reason ?? null;
  const requestedAt = readCancellationString(cancellation, "requested_at");
  const decisionReason = readCancellationString(cancellation, "decision_reason");
  const refundAmount = readCancellationNumber(cancellation, "refund_amount");
  const refundStatus = readCancellationString(cancellation, "refund_status");
  const cancellationKeys = new Set(["reason", "decision_reason", "cancelled_at", "cancelled_by_role", "cancelled_by", "refund_percent", "refund_amount", "refund_status", "requested_at"]);
  const additionalFields = Object.keys(cancellation).filter((key) => !cancellationKeys.has(key));
  const requestedAtDisplay = requestedAt
    ? formatDateTime(requestedAt, booking.timezone)
    : cancelledByRole === "admin" ? serviceBookingCopy.notApplicable : null;
  const refundStatusDisplay = refundStatus ?? (booking.payment_status === "not_required" ? serviceBookingCopy.notApplicable : null);

  return (
    <DetailSection title={serviceBookingCopy.section.cancellationDetails}>
      <DetailGrid fields={[
        ["Booking status", formatServiceBookingEnum(booking.status)],
        ["Cancelled by", actor],
        ["Cancelled at", formatDateTime(cancelledAt, booking.timezone)],
        ["Cancellation reason", reason],
        ["Decision reason", decisionReason],
        ["Refund amount", refundAmount === undefined || refundAmount === null ? null : formatCurrency(refundAmount, booking.currency)],
        ["Refund status", refundStatusDisplay],
        ["Cancellation requested at", requestedAtDisplay],
      ]} />
      {additionalFields.length > 0 ? <RecordFields value={cancellation} fields={additionalFields} emptyLabel={serviceBookingCopy.noValue} className="mt-3" /> : null}
    </DetailSection>
  );
}

function readCancellationString(value: Record<string, unknown>, key: string): string | null {
  const field = value[key];
  return typeof field === "string" && field.trim() ? field : null;
}

function readCancellationNumber(value: Record<string, unknown>, key: string): number | null | undefined {
  if (!(key in value)) return undefined;
  return typeof value[key] === "number" && Number.isFinite(value[key]) ? value[key] : null;
}

function formatCancellationActor(role: string | null, actor: string | null): string | null {
  const roleLabel = role === "admin" ? "Enterprise Admin" : role === "customer" ? "Customer" : role ? formatServiceBookingEnum(role) : null;
  return [roleLabel, actor].filter(Boolean).join(" · ") || null;
}

function ProviderBookingDetailsContent({
  booking,
  meeting,
  meetingLoading,
  meetingError,
  onRefreshMeeting,
  meetingGenerationAction,
  meetingGenerationPending,
  meetingGenerationError,
  onGenerateMeeting,
  history,
  historyLoading,
  historyError,
  onRetryHistory,
  displayTimeZone,
  showBookingNavigation,
  renderProviderActions,
}: {
  booking: ServiceBookingDetail;
  meeting: Record<string, unknown> | null;
  meetingLoading: boolean;
  meetingError: unknown;
  onRefreshMeeting: () => void;
  meetingGenerationAction: ServiceBookingMeetingGenerationAction | null;
  meetingGenerationPending: boolean;
  meetingGenerationError: unknown;
  onGenerateMeeting: () => void;
  history: ServiceBookingHistoryItem[];
  historyLoading: boolean;
  historyError: unknown;
  onRetryHistory: () => void;
  displayTimeZone?: string | null;
  showBookingNavigation: boolean;
  renderProviderActions?: (booking: ServiceBookingDetail) => ReactNode;
}) {
  const displayZone = displayTimeZone === undefined ? booking.timezone : displayTimeZone;
  const customerName = booking.customer.name || booking.customer.email;

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-lg font-bold text-[#06201c]">{booking.service_name}</h4>
            {customerName ? <p className="mt-1 text-sm font-semibold text-[#31594d]">{customerName}</p> : null}
            <p className="mt-1 text-sm text-[#52736a]">{formatServiceBookingAppointment(booking.starts_at, booking.ends_at, booking.timezone, displayTimeZone)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-[#e8f6ee] px-2.5 py-1 text-xs font-bold text-[#16825b]">{formatServiceBookingEnum(booking.status)}</span>
            <span className="rounded-full bg-[#eef4ff] px-2.5 py-1 text-xs font-bold text-[#315ea8]">{formatServiceBookingEnum(booking.payment_status)}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <DetailSection title={serviceBookingCopy.section.appointment}>
          <DetailGrid hideEmpty fields={[
            ["Starts", formatDateTime(booking.starts_at, displayZone)],
            ["Ends", formatDateTime(booking.ends_at, displayZone)],
            ["Duration", `${booking.duration_minutes} minutes`],
            ["Timezone", booking.timezone],
          ]} />
        </DetailSection>

        <DetailSection title={serviceBookingCopy.section.customer}>
          <DetailGrid hideEmpty fields={[
            ["Name", booking.customer.name],
            ["Email", booking.customer.email],
            ["Phone", booking.customer.phone],
          ]} />
        </DetailSection>

        <DetailSection title={serviceBookingCopy.section.service}>
          <DetailsNavigation booking={booking} showBookingNavigation={showBookingNavigation} />
          <DetailGrid hideEmpty fields={[
            ["Service", booking.service_name],
            ["Enterprise", booking.enterprise_name || booking.enterprise_id],
            ["Assigned Provider", booking.provider_name || booking.provider_id],
          ]} />
        </DetailSection>

        <DetailSection title={serviceBookingCopy.section.payment}>
          <DetailGrid hideEmpty fields={[
            ["Amount", formatCurrency(booking.amount, booking.currency ?? undefined)],
            ["Payment status", formatServiceBookingEnum(booking.payment_status)],
            ["Payment ID", booking.payment_id],
          ]} />
        </DetailSection>
      </div>

      <DetailSection title={serviceBookingCopy.section.delivery}>
        <p className="text-sm font-semibold text-[#06201c]">{formatServiceBookingEnum(booking.delivery_mode)}</p>
        {booking.delivery_mode === "in_person" || booking.delivery_mode === "hybrid" ? <RecordFields value={booking.venue} fields={VENUE_FIELDS} emptyLabel={serviceBookingCopy.noVenueDetails} showEmpty={false} className="mt-3" /> : null}
        {booking.delivery_mode === "virtual" || booking.delivery_mode === "hybrid" ? <MeetingDetails value={meeting} loading={meetingLoading} error={meetingError} onRefresh={onRefreshMeeting} generationAction={meetingGenerationAction} generationPending={meetingGenerationPending} generationError={meetingGenerationError} onGenerate={onGenerateMeeting} className="mt-3" showEmpty={false} /> : null}
      </DetailSection>

      <DetailSection title={serviceBookingCopy.section.activity}>
        {historyLoading ? <p role="status" className="text-sm text-[#52736a]">{serviceBookingCopy.historyLoading}</p> : null}
        {historyError ? <ReadError error={historyError} fallback={serviceBookingCopy.historyError} onRetry={onRetryHistory} /> : null}
        {!historyLoading && !historyError && history.length === 0 ? <p className="text-sm text-[#52736a]">{serviceBookingCopy.noHistory}</p> : null}
        {!historyLoading && !historyError && history.length > 0 ? <HistoryList history={history} timeZone={displayZone} compact /> : null}
      </DetailSection>

      <details className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3">
        <summary className="cursor-pointer text-sm font-bold text-[#31594d]">Additional information</summary>
        <div className="mt-3 space-y-3">
          <DetailGrid hideEmpty fields={[
            ["Booking ID", booking.id],
            ["Service ID", booking.service_id],
            ["Provider ID", booking.provider_id],
            ["Customer ID", booking.customer.user_id],
            ["Created", formatDateTime(booking.created_at, displayZone)],
            ["Notes", booking.notes],
          ]} />
          <RecordFields value={booking.venue} fields={booking.venue ? Object.keys(booking.venue) : []} emptyLabel={serviceBookingCopy.noVenueDetails} showEmpty={false} />
          <RecordFields value={booking.meeting} fields={booking.meeting ? Object.keys(booking.meeting) : []} emptyLabel={serviceBookingCopy.noMeetingDetails} showEmpty={false} />
        </div>
      </details>

      {renderProviderActions?.(booking)}
    </div>
  );
}

function DetailsNavigation({ booking, showBookingNavigation }: { booking: ServiceBookingDetail; showBookingNavigation: boolean }) {
  const serviceHref = buildSafeAdminResourceHref("services", booking.service_id);
  const bookingHref = isSafeRouteIdentifier(booking.id) ? `/admin/services/bookings?tab=bookings&booking_id=${encodeURIComponent(booking.id)}` : null;
  if (!serviceHref && (!showBookingNavigation || !bookingHref)) return null;

  return <div className="mb-3 flex flex-wrap gap-2" aria-label="Booking navigation">
    {serviceHref ? <a href={serviceHref} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-bold text-[#1f6a58] underline-offset-2 hover:bg-[#f4faf7] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">{serviceBookingCopy.viewServiceDetails}</a> : null}
    {showBookingNavigation && bookingHref ? <a href={bookingHref} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-bold text-[#1f6a58] underline-offset-2 hover:bg-[#f4faf7] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">{serviceBookingCopy.viewBookingDetails}</a> : null}
  </div>;
}

function buildSafeAdminResourceHref(resource: "services", identifier: string): string | null {
  return isSafeRouteIdentifier(identifier) ? `/admin/${resource}/${encodeURIComponent(identifier)}` : null;
}

function isSafeRouteIdentifier(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/.test(value.trim());
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4"><h4 className="text-xs font-bold uppercase tracking-[0.1em] text-[#7f9d94]">{title}</h4><div className="mt-3">{children}</div></section>;
}

function DetailGrid({ fields, className = "", hideEmpty = false }: { fields: readonly [string, string | number | null | undefined][]; className?: string; hideEmpty?: boolean }) {
  const visibleFields = hideEmpty ? fields.filter(([, value]) => value !== null && value !== undefined && value !== "") : fields;
  return visibleFields.length > 0 ? <dl className={`grid gap-x-4 gap-y-3 sm:grid-cols-2 ${className}`}>{visibleFields.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm text-[#06201c]">{value === null || value === undefined || value === "" ? serviceBookingCopy.noValue : String(value)}</dd></div>)}</dl> : null;
}

function RecordFields({ value, fields, emptyLabel, className = "", showEmpty = true }: { value: Record<string, unknown> | null; fields: readonly string[]; emptyLabel: string; className?: string; showEmpty?: boolean }) {
  const displayFields = fields.flatMap((key) => {
    const fieldValue = value?.[key];
    if (typeof fieldValue !== "string" && typeof fieldValue !== "number" && typeof fieldValue !== "boolean") return [];
    const displayValue = typeof fieldValue === "boolean"
      ? fieldValue ? serviceBookingCopy.yes : serviceBookingCopy.no
      : fieldValue;
    return [[formatServiceBookingEnum(key), displayValue === "" ? serviceBookingCopy.noValue : displayValue] as [string, string | number]];
  });

  return displayFields.length > 0 ? <DetailGrid fields={displayFields} className={className} /> : showEmpty ? <p className={`text-sm text-[#52736a] ${className}`}>{emptyLabel}</p> : null;
}

function MeetingDetails({ value, loading = false, error = null, onRefresh, generationAction, generationPending = false, generationError = null, onGenerate, className = "", showEmpty = true }: { value: Record<string, unknown> | null; loading?: boolean; error?: unknown; onRefresh?: () => void; generationAction?: ServiceBookingMeetingGenerationAction | null; generationPending?: boolean; generationError?: unknown; onGenerate?: () => void; className?: string; showEmpty?: boolean }) {
  const status = meetingDisplayStatus(value);
  const dialIn = meetingDisplayValue(value?.dial_in);
  const bookingMeeting = Boolean(value && ("booking_id" in value || "auto_generate" in value || "manual_fallback" in value));
  return (
    <div className={className}>
      {loading ? <p role="status" className="mb-3 text-sm text-[#52736a]">Loading booking-specific meeting details…</p> : null}
      {error ? <MeetingReadError error={error} onRefresh={onRefresh} /> : null}
      {generationError ? <MeetingGenerationError error={generationError} /> : null}
      {status ? <p className="mb-3 text-sm font-semibold text-[#31594d]">{status}</p> : null}
      <RecordFields value={value} fields={bookingMeeting ? BOOKING_MEETING_FIELDS : MEETING_FIELDS} emptyLabel={serviceBookingCopy.noMeetingDetails} showEmpty={showEmpty && !loading} />
      {dialIn !== null ? <DetailGrid fields={[["Dial in", dialIn]]} className="mt-3" /> : null}
      {generationAction && onGenerate ? <button type="button" disabled={generationPending} onClick={onGenerate} className="mt-3 rounded-lg border border-[#1f6a58] px-3 py-2 text-sm font-semibold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-60">{generationPending ? "Generating meeting…" : generationAction === "retry" ? "Retry generation" : "Generate meeting"}</button> : null}
      {!error && onRefresh ? <button type="button" onClick={onRefresh} disabled={generationPending} className="ml-3 mt-3 rounded-lg border border-[#d7e5df] px-3 py-2 text-sm font-semibold text-[#31594d] disabled:cursor-not-allowed disabled:opacity-60">Refresh meeting status</button> : null}
    </div>
  );
}

function MeetingReadError({ error, onRefresh }: { error: unknown; onRefresh?: () => void }) {
  const message = error instanceof ServiceBookingApiError && error.status === 403
    ? "Booking meeting details are not authorized for this role."
    : error instanceof ServiceBookingApiError && error.status === 404
      ? "No booking-specific meeting details were found."
      : "Booking-specific meeting details could not be loaded.";
  return <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#8f3b2f]"><span>{message}</span>{onRefresh ? <button type="button" onClick={onRefresh} className="font-semibold underline">Refresh meeting status</button> : null}</div>;
}

function MeetingGenerationError({ error }: { error: unknown }) {
  return <p role="alert" className="mb-3 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#8f3b2f]">{serviceBookingMeetingGenerationErrorMessage(error)} Existing generated links and manual fallback were not changed.</p>;
}

function meetingDisplayValue(value: unknown): string | number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number") return value;
  if (typeof value === "boolean") return value ? serviceBookingCopy.yes : serviceBookingCopy.no;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

function meetingDisplayStatus(value: Record<string, unknown> | null): string | null {
  if (!value) return null;
  const status = typeof value.status === "string" ? value.status.trim().toLowerCase() : "";
  const linkSource = typeof value.link_source === "string" ? value.link_source.trim().toLowerCase() : "";
  const url = typeof value.url === "string" && value.url.trim() ? value.url.trim() : null;
  const provider = typeof value.provider === "string" && value.provider.trim() ? value.provider.trim() : null;
  const needsAttention = value.needs_attention === true;

  if (linkSource === "manual") return "Manual meeting link";
  if (needsAttention || ["failed", "error"].includes(status)) return "Meeting generation failed";
  if (["pending", "processing", "generating"].includes(status)) return "Meeting generation pending";
  if (url || value.available === true || ["ready", "available", "created"].includes(status)) return "Meeting ready";
  if (!provider && ["", "none", "not_configured"].includes(status)) return "Provider connection required";
  return null;
}

function HistoryList({ history, timeZone, compact = false }: { history: ServiceBookingHistoryItem[]; timeZone: string | null; compact?: boolean }) {
  if (compact) {
    return <ol className="space-y-2">{history.map((entry, index) => <li key={`${entry.at ?? "entry"}-${index}`} className="border-l-2 border-[#b6dfce] pl-3"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><p className="text-sm font-semibold text-[#06201c]">{formatServiceBookingEnum(entry.action)}</p>{entry.at ? <time className="text-xs text-[#7f9d94]">{formatDateTime(entry.at, timeZone)}</time> : null}</div>{entry.from_status || entry.to_status ? <p className="mt-0.5 text-xs text-[#52736a]">{entry.from_status ? formatServiceBookingEnum(entry.from_status) : "New"} → {entry.to_status ? formatServiceBookingEnum(entry.to_status) : "Updated"}</p> : null}{entry.actor_name || entry.actor_role ? <p className="mt-0.5 text-xs text-[#52736a]">Actor: {entry.actor_name || entry.actor_role}</p> : null}{entry.reason ? <p className="mt-1 text-xs text-[#31594d]">{entry.reason}</p> : null}</li>)}</ol>;
  }
  return <ol className="space-y-3">{history.map((entry, index) => <li key={`${entry.at ?? "entry"}-${index}`} className="rounded-xl border border-[#e1ebe6] bg-white p-3"><p className="text-sm font-semibold text-[#06201c]">{formatServiceBookingEnum(entry.action)}</p><DetailGrid fields={[["From", entry.from_status ? formatServiceBookingEnum(entry.from_status) : null], ["To", entry.to_status ? formatServiceBookingEnum(entry.to_status) : null], ["Actor", entry.actor_name || entry.actor_role], ["When", formatDateTime(entry.at, timeZone)], ["Reason", entry.reason]]} className="mt-2" /></li>)}</ol>;
}

function formatDateTime(value: string | null | undefined, timeZone?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", ...(timeZone ? { timeZone } : {}) }).format(date);
  } catch {
    return date.toLocaleString();
  }
}
