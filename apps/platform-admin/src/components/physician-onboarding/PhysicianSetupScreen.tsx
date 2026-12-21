"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { ConsultationPolicyPanel } from "./ConsultationPolicyPanel";
import { CountriesPanel } from "./CountriesPanel";
import { ProfessionsPanel } from "./ProfessionsPanel";
import { VerificationFeeTab } from "./VerificationFeeTab";

type SetupTab = "policy" | "professions" | "countries" | "fee";
const SETUP_TABS: SetupTab[] = ["policy", "professions", "countries", "fee"];

/** Provides Platform Admin configuration for individual-provider onboarding. */
export function PhysicianSetupScreen() {
  const { t } = useTranslation("physicianOnboarding");
  const [tab, setTab] = useState<SetupTab>("countries");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % SETUP_TABS.length;
    if (event.key === "ArrowLeft") {
      nextIndex = (index + SETUP_TABS.length - 1) % SETUP_TABS.length;
    }
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = SETUP_TABS.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    setTab(SETUP_TABS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#52736a]">
          {t("common.platformEyebrow")}
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-[#06201c]">
          {t("setup.title")}
        </h1>
        <p className="text-sm text-[#52736a]">{t("setup.subtitle")}</p>
      </div>
      <div
        role="tablist"
        aria-label={t("setup.title")}
        aria-orientation="horizontal"
        className="flex flex-wrap gap-2 overflow-x-auto rounded-2xl border border-[#e1ebe6] bg-white p-2 shadow-sm"
      >
        {SETUP_TABS.map((item, index) => (
          <button
            key={item}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`physician-setup-tab-${item}`}
            aria-controls="physician-setup-panel"
            aria-selected={tab === item}
            tabIndex={tab === item ? 0 : -1}
            onClick={() => setTab(item)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
            className={`h-10 whitespace-nowrap rounded-xl px-4 text-sm transition ${
              tab === item
                ? "bg-[#e9f4ee] font-bold text-[#1f6a58]"
                : "font-semibold text-[#52736a] hover:bg-[#f4faf7] hover:text-[#06201c]"
            } focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58]`}
          >
            {t(`setup.tabs.${item}`)}
          </button>
        ))}
      </div>
      <div
        id="physician-setup-panel"
        role="tabpanel"
        aria-labelledby={`physician-setup-tab-${tab}`}
        tabIndex={0}
      >
        {tab === "policy" ? <ConsultationPolicyPanel /> : null}
        {tab === "professions" ? <ProfessionsPanel /> : null}
        {tab === "countries" ? <CountriesPanel /> : null}
        {tab === "fee" ? <VerificationFeeTab /> : null}
      </div>
    </div>
  );
}
