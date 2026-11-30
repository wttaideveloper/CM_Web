"use client";

import React, { useSyncExternalStore } from "react";

import { providerServiceCopy } from "../provider-service-copy.en";
import { readProviderServicesUrlState, updateProviderServicesUrlState, type ProviderServicesTab } from "../provider-services-state";
import { getProviderAssignedServices } from "../services/service.service";
import type { ProviderServicesExperienceScreenProps } from "../types/service-screen-config.types";
import ProviderMyServicesScreen from "./ProviderMyServicesScreen";
import ProviderBookingsPanel from "./ProviderBookingsPanel";
import ProviderSchedulePanel from "./ProviderSchedulePanel";

/** Composes the Provider Services, Schedule and Bookings experience without unsafe data fallbacks. */
export default function ProviderServicesExperienceScreen({
  enterpriseId,
  providerUserId,
  detailHrefBase = "/admin/services",
}: ProviderServicesExperienceScreenProps) {
  const activeTab = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("popstate", onStoreChange);
      return () => window.removeEventListener("popstate", onStoreChange);
    },
    () => readProviderServicesUrlState().tab,
    () => "services" as ProviderServicesTab,
  );
  const tabs: Array<{ id: ProviderServicesTab; label: string }> = [
    { id: "services", label: providerServiceCopy.experience.tabs.services },
    { id: "schedule", label: providerServiceCopy.experience.tabs.schedule },
    { id: "bookings", label: providerServiceCopy.experience.tabs.bookings },
  ];

  const selectTab = (tab: ProviderServicesTab) => {
    updateProviderServicesUrlState({ tab });
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  return (
    <section>
      <div className="mb-5 border-b border-[#e1ebe6]" role="tablist" aria-label="Provider Services">
        <div className="flex gap-2 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => selectTab(tab.id)}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold ${activeTab === tab.id ? "border-[#1f6a58] text-[#1f6a58]" : "border-transparent text-[#52736a]"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" aria-label={tabs.find((tab) => tab.id === activeTab)?.label}>
        <div hidden={activeTab !== "services"}>
          <ProviderMyServicesScreen
            providerUserId={providerUserId}
            enterpriseId={enterpriseId}
            assignedServicesLoader={getProviderAssignedServices}
            detailHrefBase={detailHrefBase}
          />
        </div>
        <div hidden={activeTab !== "schedule"}>
          <ProviderSchedulePanel enterpriseId={enterpriseId} providerUserId={providerUserId} enabled={activeTab === "schedule"} />
        </div>
        <div hidden={activeTab !== "bookings"}>
          <ProviderBookingsPanel enterpriseId={enterpriseId} providerUserId={providerUserId} enabled={activeTab === "bookings"} />
        </div>
      </div>
    </section>
  );
}
