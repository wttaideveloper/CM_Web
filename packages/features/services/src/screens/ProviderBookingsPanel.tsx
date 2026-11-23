"use client";

import React, { useState } from "react";

import { providerServiceCopy } from "../provider-service-copy.en";
import ProviderBookingDetailsPanel from "./ProviderBookingDetailsPanel";
import ProviderSessionActionsPanel from "./ProviderSessionActionsPanel";

const DEFAULT_PAGE_SIZE = "10";

/** Renders provider booking filters without calling Enterprise-scoped booking APIs. */
export default function ProviderBookingsPanel({ providerUserId }: { providerUserId: string | null }) {
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [serviceId, setServiceId] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const copy = providerServiceCopy.experience.bookings;
  const identityAvailable = Boolean(providerUserId);

  const resetFilters = () => {
    setSearch("");
    setDateFrom("");
    setDateTo("");
    setServiceId("all");
    setStatus("all");
    setPage(1);
    setPageSize(DEFAULT_PAGE_SIZE);
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-2xl font-bold text-[#06201c]">{copy.title}</h2>
        <p className="mt-1 max-w-2xl text-sm text-[#52736a]">{copy.description}</p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-semibold text-[#52736a] sm:col-span-2 lg:col-span-1">
          <span className="sr-only">{copy.search}</span>
          <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={copy.searchPlaceholder} className="h-11 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] placeholder:text-[#8ca69e]" />
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.dateFrom}</span>
          <input type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} className="h-11 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]" />
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.dateTo}</span>
          <input type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(1); }} className="h-11 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]" />
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.service}</span>
          <select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setPage(1); }} disabled className="h-11 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#52736a]" aria-describedby="provider-bookings-service-help">
            <option value="all">{copy.allServices}</option>
          </select>
          <span id="provider-bookings-service-help" className="mt-1 block text-xs font-normal text-[#7f9d94]">{copy.serviceUnavailable}</span>
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.status}</span>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-11 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]">
            <option value="all">{copy.allStatuses}</option>
            <option value="upcoming">{copy.upcoming}</option>
            <option value="pending">{copy.pending}</option>
            <option value="confirmed">{copy.confirmed}</option>
            <option value="in_progress">{copy.inProgress}</option>
            <option value="completed">{copy.completed}</option>
            <option value="cancelled">{copy.cancelled}</option>
            <option value="no_show">{copy.noShow}</option>
          </select>
        </label>
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.pageSize}</span>
          <select value={pageSize} onChange={(event) => { setPageSize(event.target.value); setPage(1); }} className="h-11 w-full rounded-xl border border-[#d7e5df] px-3 text-sm text-[#06201c]">
            {["10", "20", "50"].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#7f9d94]">{copy.filtersPreserved}</p>
        <button type="button" onClick={resetFilters} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58]">{copy.reset}</button>
      </div>

      <div className="mt-5 rounded-2xl border border-[#f0dfb2] bg-[#fffaf0] px-4 py-5" role="status">
        <p className="font-bold text-[#805900]">{identityAvailable ? copy.unavailableTitle : providerServiceCopy.identityUnavailableTitle}</p>
        <p className="mt-1 text-sm text-[#805900]">{identityAvailable ? copy.unavailableDescription : copy.identityDescription}</p>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <ProviderBookingDetailsPanel />
        <ProviderSessionActionsPanel />
      </div>

      <div className="mt-5 flex items-center justify-end gap-2">
        <button type="button" disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] disabled:opacity-40">{copy.previous}</button>
        <span className="text-sm font-semibold text-[#52736a]">{copy.page.replace("{{page}}", String(page))}</span>
        <button type="button" disabled className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] disabled:opacity-40">{copy.next}</button>
      </div>
    </section>
  );
}
