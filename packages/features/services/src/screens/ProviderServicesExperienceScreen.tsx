"use client";

import React, { useState } from "react";

import { providerServiceCopy } from "../provider-service-copy.en";
import { updateProviderServicesUrlState, type ProviderServicesTab } from "../provider-services-state";
import type { ProviderServicesExperienceScreenProps } from "../types/service-screen-config.types";
import ServicesListScreen from "./ServicesListScreen";
import ProviderBookingsPanel from "./ProviderBookingsPanel";
import ProviderSchedulePanel from "./ProviderSchedulePanel";

/** Composes the Provider Services, Schedule and Bookings experience without unsafe data fallbacks. */
export default function ProviderServicesExperienceScreen({
  enterpriseId,
  enterpriseName,
  providerUserId,
  detailHrefBase = "/admin/services",
}: ProviderServicesExperienceScreenProps) {
  const [activeTab, setActiveTab] = useState<ProviderServicesTab>("services");
  const tabs: Array<{ id: ProviderServicesTab; label: string }> = [
    { id: "services", label: providerServiceCopy.experience.tabs.services },
    { id: "schedule", label: providerServiceCopy.experience.tabs.schedule },
    { id: "bookings", label: providerServiceCopy.experience.tabs.bookings },
  ];

  const selectTab = (tab: ProviderServicesTab) => {
    setActiveTab(tab);
    updateProviderServicesUrlState({ tab });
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
          <ServicesListScreen
            enterpriseFilterId={enterpriseId}
            enterpriseName={enterpriseName}
            detailHrefBase={detailHrefBase}
            editHrefBase={detailHrefBase}
            readOnly
          />
        </div>
        <div hidden={activeTab !== "schedule"}>
          <ProviderSchedulePanel providerUserId={providerUserId} />
        </div>
        <div hidden={activeTab !== "bookings"}>
          <ProviderBookingsPanel providerUserId={providerUserId} />
        </div>
      </div>
    </section>
  );
}
