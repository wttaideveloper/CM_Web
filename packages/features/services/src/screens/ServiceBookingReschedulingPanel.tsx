"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useMemo, useState } from "react";

import {
  formatServiceBookingAppointment,
  formatServiceBookingEnum,
} from "../service-booking-management";
import {
  acceptServiceBookingReschedule,
  createServiceBookingRescheduleProposal,
  declineServiceBookingReschedule,
  getServiceBookingReschedules,
  ServiceBookingApiError,
  serviceBookingRescheduleErrorMessage,
  withdrawServiceBookingReschedule,
  type ServiceBookingRescheduleDecisionPayload,
} from "../service-booking.service";
import type { ServiceBookingDetail, ServiceBookingReschedule } from "../service-booking.models";
import {
  formatServiceBookingSlotReason,
  formatServiceBookingSlotTime,
  type ServiceBookingSlot,
} from "../service-booking-operations.models";
import { getServiceBookingSlots } from "../service-booking-operations.service";
import { serviceBookingCopy } from "../service-booking-copy.en";

type DecisionAction = "accept" | "decline" | "withdraw";

/** Renders Enterprise-only reschedule history and backend-authorized actions. */
export function ServiceBookingReschedulingPanel({ booking, enabled = true }: { booking: ServiceBookingDetail; enabled?: boolean }) {
  const copy = serviceBookingCopy;
  const queryClient = useQueryClient();
  const [proposalOpen, setProposalOpen] = useState(false);
  const [proposalDate, setProposalDate] = useState(() => dateInTimezone(booking.starts_at, booking.timezone));
  const [selectedSlotKey, setSelectedSlotKey] = useState("");
  const [proposalReason, setProposalReason] = useState("");
  const [decision, setDecision] = useState<{ action: DecisionAction; reschedule: ServiceBookingReschedule } | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const recordsQuery = useQuery({
    queryKey: ["enterprise-service-booking-reschedules", booking.id],
    queryFn: ({ signal }) => getServiceBookingReschedules(booking.id, signal),
    enabled,
    staleTime: 15_000,
    retry: (failureCount, error) => !(error instanceof ServiceBookingApiError && [401, 403, 404, 422].includes(error.status)) && failureCount < 1,
  });
  const records = useMemo(() => recordsQuery.data ?? [], [recordsQuery.data]);
  const activeReschedule = booking.active_reschedule ?? records.find((record) => record.status === "pending") ?? null;
  const displayedRecords = useMemo(() => {
    if (!booking.active_reschedule || records.some((record) => record.id === booking.active_reschedule?.id)) return records;
    return [booking.active_reschedule, ...records];
  }, [booking.active_reschedule, records]);
  const canPropose = booking.status === "confirmed" && booking.can_reschedule && !activeReschedule;

  const slotsQuery = useQuery({
    queryKey: ["service-booking-slots", booking.service_id, proposalDate, booking.delivery_mode, booking.timezone, booking.provider_id],
    queryFn: ({ signal }) => getServiceBookingSlots(booking.service_id, {
      date: proposalDate,
      deliveryMode: booking.delivery_mode,
      providerId: booking.provider_id ?? undefined,
      timezone: booking.timezone,
    }, signal),
    enabled: Boolean(enabled && proposalOpen && canPropose),
    retry: false,
  });
  const slotDay = slotsQuery.data?.days.find((day) => day.date === proposalDate);
  const availableSlots = slotDay?.slots ?? [];
  const selectedSlot = availableSlots.find((slot) => `${proposalDate}:${slot.starts_at}` === selectedSlotKey) ?? null;

  const refreshRescheduleQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-detail", booking.id] }),
      queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-reschedules", booking.id] }),
      queryClient.invalidateQueries({ queryKey: ["enterprise-service-booking-history", booking.id] }),
      queryClient.invalidateQueries({ queryKey: ["enterprise-service-bookings"] }),
      queryClient.invalidateQueries({ queryKey: ["service-booking-slots"] }),
    ]);
  };

  const proposalMutation = useMutation({
    mutationFn: () => createServiceBookingRescheduleProposal(booking.id, {
      new_starts_at: selectedSlot?.starts_at ?? "",
      reason: proposalReason,
    }),
    retry: false,
    onSuccess: async () => {
      setProposalOpen(false);
      setSelectedSlotKey("");
      setProposalReason("");
      setSuccessMessage(copy.rescheduleProposalCreated);
      await refreshRescheduleQueries();
    },
  });

  const decisionMutation = useMutation({
    mutationFn: async ({ action, reschedule, reason }: { action: DecisionAction; reschedule: ServiceBookingReschedule; reason?: string }) => {
      const payload: ServiceBookingRescheduleDecisionPayload = reason?.trim() ? { reason: reason.trim() } : {};
      if (action === "accept") return acceptServiceBookingReschedule(reschedule.id, payload);
      if (action === "decline") return declineServiceBookingReschedule(reschedule.id, payload);
      return withdrawServiceBookingReschedule(reschedule.id, payload);
    },
    retry: false,
    onSuccess: async () => {
      setDecision(null);
      setDecisionReason("");
      setSuccessMessage(copy.rescheduleActionComplete);
      await refreshRescheduleQueries();
    },
  });

  const submitProposal = () => {
    if (!selectedSlot || !proposalReason.trim() || proposalMutation.isPending) return;
    proposalMutation.mutate();
  };

  const openDecision = (action: DecisionAction, reschedule: ServiceBookingReschedule) => {
    setSuccessMessage(null);
    setDecisionReason("");
    setDecision({ action, reschedule });
  };

  const confirmDecision = () => {
    if (!decision || decisionMutation.isPending) return;
    decisionMutation.mutate({ action: decision.action, reschedule: decision.reschedule, reason: decisionReason });
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="service-booking-rescheduling-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="service-booking-rescheduling-title" className="text-base font-bold text-[#06201c]">{copy.reschedulingTitle}</h3>
          <p className="mt-1 text-sm text-[#52736a]">{copy.reschedulingDescription}</p>
        </div>
        {typeof booking.reschedule_count === "number" ? <span className="text-sm font-semibold text-[#52736a]">{copy.rescheduleAcceptedCount}: {booking.reschedule_count}</span> : null}
      </div>

      <div className="mt-4 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-4 text-sm">
        <p className="font-semibold text-[#06201c]">{booking.can_reschedule ? copy.rescheduleEligible : copy.rescheduleBlocked}</p>
        {!booking.can_reschedule && booking.reschedule_blocked_reason ? <p className="mt-1 text-[#52736a]">{booking.reschedule_blocked_reason}</p> : null}
        {activeReschedule ? <p className="mt-2 text-[#805900]">{copy.rescheduleActive}: {formatServiceBookingEnum(activeReschedule.kind)} · {formatServiceBookingEnum(activeReschedule.status)}</p> : null}
      </div>

      {successMessage ? <p role="status" className="mt-3 text-sm font-semibold text-[#1f6a58]">{successMessage}</p> : null}
      {canPropose && !proposalOpen ? <button type="button" onClick={() => { setSuccessMessage(null); setProposalOpen(true); }} className="mt-4 h-10 rounded-full bg-[#1f6a58] px-4 text-sm font-bold text-white">{copy.reschedulePropose}</button> : null}
      {proposalOpen && canPropose ? <ProposalForm
        copy={copy}
        date={proposalDate}
        onDateChange={(value) => { setProposalDate(value); setSelectedSlotKey(""); }}
        slots={availableSlots}
        selectedSlotKey={selectedSlotKey}
        onSelectSlot={(slot) => setSelectedSlotKey(`${proposalDate}:${slot.starts_at}`)}
        selectedSlot={selectedSlot}
        timezone={slotsQuery.data?.time_zone ?? booking.timezone}
        reason={proposalReason}
        onReasonChange={setProposalReason}
        loading={slotsQuery.isPending}
        error={slotsQuery.isError ? slotsQuery.error : proposalMutation.isError ? proposalMutation.error : null}
        submitting={proposalMutation.isPending}
        onSubmit={submitProposal}
        onCancel={() => { setProposalOpen(false); setSelectedSlotKey(""); setProposalReason(""); }}
      /> : null}

      <div className="mt-5">
        <h4 className="text-sm font-bold text-[#06201c]">{copy.rescheduleHistory}</h4>
        {recordsQuery.isPending ? <p role="status" className="mt-2 text-sm text-[#52736a]">{copy.rescheduleLoading}</p> : null}
        {recordsQuery.isError ? <div role="alert" className="mt-2 rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-3 text-sm text-[#8f3b2f]"><p>{copy.rescheduleError}</p><button type="button" onClick={() => void recordsQuery.refetch()} className="mt-2 rounded-lg border border-[#d8a7a0] px-3 py-1.5 font-semibold">{copy.retry}</button></div> : null}
        {!recordsQuery.isPending && !recordsQuery.isError && displayedRecords.length === 0 ? <p className="mt-2 text-sm text-[#52736a]">{copy.rescheduleNoHistory}</p> : null}
        {displayedRecords.length > 0 ? <div className="mt-3 space-y-3">{displayedRecords.map((record) => <RescheduleRecord key={record.id} record={record} timezone={booking.timezone} copy={copy} onAction={openDecision} />)}</div> : null}
      </div>

      {decision ? <DecisionDialog
        action={decision.action}
        record={decision.reschedule}
        copy={copy}
        reason={decisionReason}
        onReasonChange={setDecisionReason}
        submitting={decisionMutation.isPending}
        error={decisionMutation.isError ? decisionMutation.error : null}
        onConfirm={confirmDecision}
        onCancel={() => setDecision(null)}
      /> : null}
    </section>
  );
}

function ProposalForm({ copy, date, onDateChange, slots, selectedSlotKey, onSelectSlot, selectedSlot, timezone, reason, onReasonChange, loading, error, submitting, onSubmit, onCancel }: {
  copy: typeof serviceBookingCopy;
  date: string;
  onDateChange: (value: string) => void;
  slots: ServiceBookingSlot[];
  selectedSlotKey: string;
  onSelectSlot: (slot: ServiceBookingSlot) => void;
  selectedSlot: ServiceBookingSlot | null;
  timezone: string;
  reason: string;
  onReasonChange: (value: string) => void;
  loading: boolean;
  error: unknown;
  submitting: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return <div className="mt-4 rounded-xl border border-[#d7e5df] bg-[#f9fcfa] p-4">
    <p className="text-sm text-[#52736a]">{copy.rescheduleProposalDescription}</p>
    <label className="mt-3 block text-sm font-semibold text-[#06201c]"><span>{copy.rescheduleDate}</span><input type="date" value={date} onChange={(event) => onDateChange(event.target.value)} disabled={submitting} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3" /></label>
    <fieldset className="mt-3"><legend className="text-sm font-semibold text-[#06201c]">{copy.rescheduleSlots}</legend>{loading ? <p role="status" className="mt-2 text-sm text-[#52736a]">{copy.rescheduleLoadingSlots}</p> : null}{!loading && slots.length === 0 ? <p className="mt-2 text-sm text-[#52736a]">{copy.rescheduleNoSlots}</p> : null}{!loading && slots.length > 0 && !selectedSlot ? <p className="mt-2 text-sm text-[#805900]">{copy.rescheduleSelectSlot}</p> : null}<div className="mt-2 grid gap-2 sm:grid-cols-2">{slots.map((slot) => { const isSelected = selectedSlotKey === `${date}:${slot.starts_at}` && selectedSlot?.starts_at === slot.starts_at; return <button key={`${slot.starts_at}-${slot.ends_at}`} type="button" aria-pressed={isSelected} disabled={!slot.available || submitting} onClick={() => onSelectSlot(slot)} className={`rounded-xl border p-3 text-left text-sm transition-colors ${isSelected ? "border-[#1f6a58] bg-[#e8f6ee] ring-2 ring-[#b8d8cc]" : "border-[#d7e5df] bg-white"} disabled:cursor-not-allowed disabled:opacity-50`}><span className="block font-semibold text-[#06201c]">{formatServiceBookingSlotTime(slot.starts_at, slot.ends_at, timezone)}</span><span className="mt-1 block text-xs text-[#52736a]">{slot.available ? copy.availableSeats.replace("{{available}}", String(slot.available_seats)).replace("{{capacity}}", String(slot.capacity)) : formatServiceBookingSlotReason(slot.reason)}</span></button>; })}</div></fieldset>
    <label className="mt-3 block text-sm font-semibold text-[#06201c]">{copy.rescheduleReason}<span className="font-normal text-[#8f3b2f]"> *</span><textarea value={reason} onChange={(event) => onReasonChange(event.target.value)} disabled={submitting} rows={3} className="mt-1 w-full rounded-xl border border-[#d7e5df] bg-white p-3 font-normal" />{!reason.trim() ? <span className="mt-1 block text-xs font-normal text-[#8f3b2f]">{copy.rescheduleReasonRequired}</span> : null}</label>
    {error ? <p role="alert" className="mt-2 text-sm font-semibold text-[#8f3b2f]">{serviceBookingRescheduleErrorMessage(error)}</p> : null}
    <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={onCancel} disabled={submitting} className="h-9 rounded-full border border-[#d7e5df] px-3 text-sm font-semibold text-[#52736a]">{copy.cancel}</button><button type="button" onClick={onSubmit} disabled={!selectedSlot || !reason.trim() || submitting} className="h-9 rounded-full bg-[#1f6a58] px-3 text-sm font-bold text-white disabled:opacity-50">{submitting ? copy.rescheduleSubmittingProposal : copy.reschedulePropose}</button></div>
  </div>;
}

function RescheduleRecord({ record, timezone, copy, onAction }: { record: ServiceBookingReschedule; timezone: string; copy: typeof serviceBookingCopy; onAction: (action: DecisionAction, record: ServiceBookingReschedule) => void }) {
  const isPending = record.status === "pending";
  return <article className="rounded-xl border border-[#edf3f0] p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-[#06201c]">{record.kind === "customer_request" ? copy.rescheduleCustomerRequest : copy.rescheduleAdminProposal}</p><p className="mt-1 text-xs text-[#52736a]">{formatServiceBookingEnum(record.status)}</p></div><div className="flex flex-wrap gap-2">{isPending && record.kind === "customer_request" ? <><button type="button" onClick={() => onAction("accept", record)} className="rounded-full border border-[#b8d8cc] px-3 py-1.5 text-xs font-semibold text-[#1f6a58]">{copy.rescheduleAccept}</button><button type="button" onClick={() => onAction("decline", record)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#52736a]">{copy.rescheduleDecline}</button></> : null}{isPending && record.kind === "admin_proposal" ? <button type="button" onClick={() => onAction("withdraw", record)} className="rounded-full border border-[#d7e5df] px-3 py-1.5 text-xs font-semibold text-[#52736a]">{copy.rescheduleWithdraw}</button> : null}</div></div><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><Info label={copy.rescheduleOriginalTime} value={formatOptionalTime(record.old_starts_at, record.old_ends_at, timezone)} /><Info label={copy.rescheduleProposedTime} value={formatOptionalTime(record.new_starts_at, record.new_ends_at, timezone)} /><Info label={copy.rescheduleRequestedBy} value={record.requested_by_role} /><Info label={copy.rescheduleDecidedBy} value={record.decided_by_role} /><Info label={copy.rescheduleReason} value={record.reason} /><Info label={copy.rescheduleDecisionReason} value={record.decision_reason} /><Info label={copy.rescheduleExpiry} value={formatServiceBookingRescheduleTimestamp(record.hold_expires_at, timezone, copy.unavailable)} /><Info label={copy.rescheduleCreated} value={formatServiceBookingRescheduleTimestamp(record.created_at, timezone, copy.unavailable)} /><Info label={copy.rescheduleDecided} value={formatServiceBookingRescheduleTimestamp(record.decided_at, timezone, copy.unavailable)} /></dl>{record.kind === "admin_proposal" && isPending ? <p className="mt-3 text-xs text-[#805900]">{copy.reschedulePendingCustomer}</p> : null}</article>;
}

function DecisionDialog({ action, record, copy, reason, onReasonChange, submitting, error, onConfirm, onCancel }: { action: DecisionAction; record: ServiceBookingReschedule; copy: typeof serviceBookingCopy; reason: string; onReasonChange: (value: string) => void; submitting: boolean; error: unknown; onConfirm: () => void; onCancel: () => void }) {
  const title = action === "accept" ? copy.rescheduleConfirmAccept : action === "decline" ? copy.rescheduleConfirmDecline : copy.rescheduleConfirmWithdraw;
  return <div className="fixed inset-0 z-[120] flex items-end bg-[#06201c]/35 p-0 sm:items-center sm:justify-center sm:p-5" role="presentation"><div role="dialog" aria-modal="true" className="w-full rounded-t-2xl bg-white p-5 shadow-2xl sm:max-w-xl sm:rounded-2xl"><h4 className="text-lg font-bold text-[#06201c]">{title}</h4><p className="mt-2 text-sm text-[#52736a]">{formatServiceBookingEnum(record.kind)} · {formatServiceBookingEnum(record.status)}</p><label className="mt-4 block text-sm font-semibold text-[#06201c]">{copy.rescheduleDecisionReasonOptional}<textarea value={reason} onChange={(event) => onReasonChange(event.target.value)} disabled={submitting} rows={3} className="mt-1 w-full rounded-xl border border-[#d7e5df] p-3 font-normal" /></label>{error ? <p role="alert" className="mt-2 text-sm text-[#8f3b2f]">{serviceBookingRescheduleErrorMessage(error)}</p> : null}<div className="mt-4 flex justify-end gap-2"><button type="button" onClick={onCancel} disabled={submitting} className="h-9 rounded-full border border-[#d7e5df] px-3 text-sm font-semibold text-[#52736a]">{copy.rescheduleKeep}</button><button type="button" onClick={onConfirm} disabled={submitting} className="h-9 rounded-full bg-[#1f6a58] px-3 text-sm font-bold text-white disabled:opacity-50">{submitting ? copy.rescheduleSubmitting : copy.rescheduleConfirm}</button></div></div></div>;
}

function Info({ label, value }: { label: string; value: string | null }) {
  return value ? <div><dt className="text-xs font-semibold text-[#52736a]">{label}</dt><dd className="mt-1 break-words text-sm text-[#06201c]">{value}</dd></div> : null;
}

function dateInTimezone(value: string, timezone: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return value.slice(0, 10);
  }
}

function formatOptionalTime(start: string | null, end: string | null, timezone: string): string | null {
  if (!start || !end) return null;
  return formatServiceBookingAppointment(start, end, timezone);
}

export function formatServiceBookingRescheduleTimestamp(value: string | null, timezone: string, unavailableLabel: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return unavailableLabel;

  try {
    const formatted = new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: timezone,
    }).format(date).replace(/ (am|pm)$/, (_, period: string) => ` ${period.toUpperCase()}`);
    const formatterTimezoneLabel = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      timeZoneName: "short",
    }).formatToParts(date).find((part) => part.type === "timeZoneName")?.value;
    const timezoneLabel = timezone === "Asia/Kolkata" || timezone === "Asia/Calcutta"
      ? "IST"
      : formatterTimezoneLabel;
    return timezoneLabel ? `${formatted} ${timezoneLabel}` : formatted;
  } catch {
    return unavailableLabel;
  }
}
