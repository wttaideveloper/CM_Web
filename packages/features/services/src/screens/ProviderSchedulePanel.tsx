"use client";

import React, { useState } from "react";

import { providerServiceCopy } from "../provider-service-copy.en";
import {
  formatProviderDateLabel,
  getProviderTodayDate,
  normalizeProviderDate,
  readProviderServicesUrlState,
  shiftProviderDate,
  updateProviderServicesUrlState,
  type ProviderScheduleView,
} from "../provider-services-state";

/** Renders safe schedule controls without querying an unverified provider booking API. */
export default function ProviderSchedulePanel({ providerUserId }: { providerUserId: string | null }) {
  const initialUrlState = readProviderServicesUrlState();
  const [view, setView] = useState<ProviderScheduleView>(initialUrlState.view);
  const [selectedDate, setSelectedDate] = useState(initialUrlState.date);

  const copy = providerServiceCopy.experience.schedule;
  const identityAvailable = Boolean(providerUserId);

  const changeView = (nextView: ProviderScheduleView) => {
    const nextDate = nextView === "today" ? getProviderTodayDate() : selectedDate;
    setView(nextView);
    setSelectedDate(nextDate);
    updateProviderServicesUrlState({ view: nextView, date: nextDate });
  };

  const moveDate = (days: number) => {
    const nextDate = shiftProviderDate(selectedDate, days);
    setSelectedDate(nextDate);
    setView("day");
    updateProviderServicesUrlState({ view: "day", date: nextDate });
  };

  const selectDate = (value: string) => {
    const nextDate = normalizeProviderDate(value);
    setSelectedDate(nextDate);
    setView("day");
    updateProviderServicesUrlState({ view: "day", date: nextDate });
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#06201c]">{copy.title}</h2>
          <p className="mt-1 max-w-2xl text-sm text-[#52736a]">{copy.description}</p>
        </div>
        <div className="flex rounded-full border border-[#d7e5df] bg-[#f9fcfa] p-1" role="group" aria-label="Schedule view">
          {(["today", "day", "week"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => changeView(option)}
              className={`rounded-full px-4 py-2 text-sm font-bold ${view === option ? "bg-[#1f6a58] text-white" : "text-[#52736a]"}`}
              aria-pressed={view === option}
            >
              {copy[option]}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-2">
        <button type="button" onClick={() => moveDate(view === "week" ? -7 : -1)} className="h-11 rounded-xl border border-[#d7e5df] px-3 text-sm font-semibold text-[#1f6a58]" aria-label={view === "week" ? copy.previousWeek : copy.previousDay}>
          ←
        </button>
        <label className="min-w-[12rem] flex-1 text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.date}</span>
          <input type="date" value={selectedDate} onChange={(event) => selectDate(event.target.value)} className="h-11 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c]" />
        </label>
        <button type="button" onClick={() => moveDate(view === "week" ? 7 : 1)} className="h-11 rounded-xl border border-[#d7e5df] px-3 text-sm font-semibold text-[#1f6a58]" aria-label={view === "week" ? copy.nextWeek : copy.nextDay}>
          →
        </button>
        <button type="button" onClick={() => changeView("today")} className="h-11 rounded-xl border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58]">{copy.today}</button>
      </div>

      <p className="mt-3 text-sm font-semibold text-[#52736a]" aria-live="polite">{copy.selectedDateLabel}: {formatProviderDateLabel(selectedDate)}</p>

      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <label className="text-sm font-semibold text-[#52736a]">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{copy.service}</span>
          <select disabled className="h-11 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm text-[#52736a]" defaultValue="all" aria-describedby="provider-schedule-service-help">
            <option value="all">{copy.allServices}</option>
          </select>
          <span id="provider-schedule-service-help" className="mt-1 block text-xs font-normal text-[#7f9d94]">{copy.serviceUnavailable}</span>
        </label>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {[copy.upcoming, copy.selectedDate].map((label) => (
          <div key={label} className="rounded-2xl border border-dashed border-[#c7ddd4] bg-[#f9fcfa] p-4">
            <p className="text-sm font-bold text-[#06201c]">{label}</p>
            <p className="mt-1 text-sm text-[#52736a]">{view === "week" ? copy.weeklyView : formatProviderDateLabel(selectedDate)}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-2xl border border-[#f0dfb2] bg-[#fffaf0] px-4 py-5" role="status">
        <p className="font-bold text-[#805900]">{identityAvailable ? copy.unavailableTitle : providerServiceCopy.identityUnavailableTitle}</p>
        <p className="mt-1 text-sm text-[#805900]">{identityAvailable ? copy.unavailableDescription : copy.identityDescription}</p>
      </div>
    </section>
  );
}
