"use client";

import { useState } from "react";
import type { ProductOrder } from "../../types/product-order.types";
import {
  CARRIERS,
  TRACKING_PATTERN,
  TRACKING_URL_PATTERN,
  orderNumber,
} from "./product-order-ui";

export interface ShipOrderValues {
  carrier: string;
  tracking: string;
  trackingUrl: string;
}

export interface ShipOrderModalProps {
  order: ProductOrder;
  busy: boolean;
  onClose: () => void;
  onSubmit: (values: ShipOrderValues) => void;
}

export function ShipOrderModal({ order, busy, onClose, onSubmit }: ShipOrderModalProps) {
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");

  const trimmedTracking = tracking.trim();
  const trackingInvalid = trimmedTracking.length > 0 && !TRACKING_PATTERN.test(trimmedTracking);
  const trimmedUrl = trackingUrl.trim();
  const urlInvalid = trimmedUrl.length > 0 && !TRACKING_URL_PATTERN.test(trimmedUrl);
  const canSubmit = Boolean(carrier.trim()) && TRACKING_PATTERN.test(trimmedTracking) && !urlInvalid && !busy;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06201c]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ship-order-title"
      onClick={onClose}
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h2 id="ship-order-title" className="text-lg font-bold text-[#06201c]">
          Ship Order {orderNumber(order)}
        </h2>
        <p className="mt-1 text-sm text-[#52736a]">
          Enter the carrier and tracking number to mark this order as shipped.
        </p>

        <form
          className="mt-4 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!canSubmit) return;
            onSubmit({ carrier: carrier.trim(), tracking: trimmedTracking, trackingUrl: trimmedUrl });
          }}
        >
          <label className="block text-sm font-semibold text-[#06201c]">
            Carrier
            <select
              value={carrier}
              onChange={(event) => setCarrier(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] outline-none focus:border-[#1f6a58] focus:ring-2 focus:ring-[#1f6a58]/15"
            >
              <option value="">Select carrier</option>
              {CARRIERS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-semibold text-[#06201c]">
            Tracking Number
            <input
              value={tracking}
              onChange={(event) => setTracking(event.target.value)}
              aria-invalid={trackingInvalid}
              aria-describedby="ship-tracking-help"
              className={`mt-1.5 h-11 w-full rounded-xl border bg-white px-3 text-sm text-[#06201c] outline-none focus:ring-2 focus:ring-[#1f6a58]/15 ${
                trackingInvalid ? "border-[#b42318]" : "border-[#d7e5df] focus:border-[#1f6a58]"
              }`}
              placeholder="e.g. BD123456789"
              autoComplete="off"
            />
            <span
              id="ship-tracking-help"
              className={`mt-1 block text-xs ${trackingInvalid ? "text-[#b42318]" : "text-[#7f9d94]"}`}
            >
              {trackingInvalid
                ? "Use 3–40 letters, numbers or dashes."
                : "Alphanumeric tracking reference, 3–40 characters."}
            </span>
          </label>

          <label className="block text-sm font-semibold text-[#06201c]">
            Tracking URL <span className="font-normal text-[#7f9d94]">(optional)</span>
            <input
              value={trackingUrl}
              onChange={(event) => setTrackingUrl(event.target.value)}
              aria-invalid={urlInvalid}
              aria-describedby="ship-url-help"
              className={`mt-1.5 h-11 w-full rounded-xl border bg-white px-3 text-sm text-[#06201c] outline-none focus:ring-2 focus:ring-[#1f6a58]/15 ${
                urlInvalid ? "border-[#b42318]" : "border-[#d7e5df] focus:border-[#1f6a58]"
              }`}
              placeholder="https://..."
              autoComplete="off"
            />
            <span id="ship-url-help" className={`mt-1 block text-xs ${urlInvalid ? "text-[#b42318]" : "text-[#7f9d94]"}`}>
              {urlInvalid ? "Enter a valid http(s) link." : "Link customers can use to track the parcel."}
            </span>
          </label>

          <div className="flex flex-wrap justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 items-center rounded-full border border-[#d7e5df] px-5 text-sm font-bold text-[#52736a] hover:bg-[#f4faf7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex h-11 items-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#175245] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Shipping..." : "Mark Shipped"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
