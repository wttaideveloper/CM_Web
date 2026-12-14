"use client";

import React, { useEffect, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { providerServiceCopy } from "../provider-service-copy.en";
import { getAllProviderAssignedServices } from "../services/service.service";
import { readProviderServicesUrlState, updateProviderServicesUrlState } from "../provider-services-state";
import ProviderBookingDetailsPanel from "./ProviderBookingDetailsPanel";
import ProviderSessionActionsPanel from "./ProviderSessionActionsPanel";
import { ServiceBookingCalendarPanel } from "./ServiceBookingCalendarPanel";

/** Renders the backend-authorized Provider Service Appointment Calendar and existing booking details. */
export default function ProviderSchedulePanel({ enterpriseId, providerUserId, enabled = true }: { enterpriseId: string; providerUserId: string | null; enabled?: boolean }) {
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(() => readProviderServicesUrlState().bookingId);
  const identityAvailable = Boolean(providerUserId);
  const copy = providerServiceCopy.experience.schedule;
  const servicesQuery = useQuery({
    queryKey: ["provider-services", "schedule-calendar-options", enterpriseId, providerUserId],
    queryFn: ({ signal }) => getAllProviderAssignedServices({ enterpriseId }, signal),
    enabled: Boolean(enabled && identityAvailable && enterpriseId),
    staleTime: 30_000,
    retry: 1,
  });

  useEffect(() => {
    const syncSelectedBooking = () => setSelectedBookingId(readProviderServicesUrlState().bookingId);
    window.addEventListener("popstate", syncSelectedBooking);
    return () => window.removeEventListener("popstate", syncSelectedBooking);
  }, []);

  const selectBooking = (bookingId: string) => {
    setSelectedBookingId(bookingId);
    updateProviderServicesUrlState({ tab: "schedule", bookingId }, "push");
  };

  const clearBookingSelection = () => {
    setSelectedBookingId(null);
    updateProviderServicesUrlState({ bookingId: undefined });
  };

  return (
    <section>
      {!identityAvailable ? <div className="rounded-2xl border border-[#f0dfb2] bg-[#fffaf0] px-4 py-5" role="status"><p className="font-bold text-[#805900]">{providerServiceCopy.identityUnavailableTitle}</p><p className="mt-1 text-sm text-[#805900]">{copy.identityDescription}</p></div> : (
        <>
          <ServiceBookingCalendarPanel
            enterpriseId={enterpriseId}
            enabled={enabled}
            serviceOptions={servicesQuery.data ?? []}
            providerUserId={providerUserId}
            scope="provider"
            defaultView="month"
            urlParamPrefix=""
            title={copy.title}
            description={copy.description}
            onSelectBooking={selectBooking}
          />
          {servicesQuery.isError ? <p className="mt-2 text-xs font-semibold text-[#8f3b2f]" role="alert">{copy.serviceLoadError}</p> : null}
        </>
      )}

      {selectedBookingId ? <div className="mt-5"><ProviderBookingDetailsPanel bookingId={selectedBookingId} onClearSelection={clearBookingSelection}>{(booking) => <ProviderSessionActionsPanel booking={booking} />}</ProviderBookingDetailsPanel></div> : null}
    </section>
  );
}
