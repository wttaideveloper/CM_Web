"use client";

import React, { type ReactNode } from "react";

import { ServiceBookingDetailsPanel } from "./ServiceBookingDetailsPanel";
import type { ServiceBookingDetail } from "../service-booking.service";

/** Renders an authorized provider booking detail and history in browser-local time. */
export default function ProviderBookingDetailsPanel({
  bookingId,
  onClearSelection,
  children,
  autoScrollToDetails = true,
}: {
  bookingId: string | null;
  onClearSelection: () => void;
  children?: (booking: ServiceBookingDetail) => ReactNode;
  autoScrollToDetails?: boolean;
}) {
  return <ServiceBookingDetailsPanel bookingId={bookingId} onClearSelection={onClearSelection} autoScrollToDetails={autoScrollToDetails} displayTimeZone={null} variant="provider" renderProviderActions={children} />;
}
