"use client";

import React from "react";

import { providerServiceCopy } from "../provider-service-copy.en";

export type ProviderBookingDetailsState = "idle" | "loading" | "error" | "unauthorized" | "unavailable";

/** Presents safe provider booking detail states without calling an unverified booking endpoint. */
export default function ProviderBookingDetailsPanel({
  state = "unavailable",
  bookingId = null,
}: {
  state?: ProviderBookingDetailsState;
  bookingId?: string | null;
}) {
  const copy = providerServiceCopy.experience.bookings.details;
  const message = (() => {
    if (state === "idle") return bookingId ? copy.noSelection : copy.unavailable;
    if (state === "loading") return copy.loading;
    if (state === "error") return copy.error;
    if (state === "unauthorized") return copy.unauthorized;
    return copy.unavailable;
  })();

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5" aria-labelledby="provider-booking-details-title">
      <h3 id="provider-booking-details-title" className="text-lg font-bold text-[#06201c]">{copy.title}</h3>
      <p className="mt-2 text-sm text-[#52736a]">{message}</p>
    </section>
  );
}
