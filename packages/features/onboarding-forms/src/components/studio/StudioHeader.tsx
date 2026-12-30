"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export type StudioMode = "setup" | "builder" | "preview";

type StudioHeaderProps = {
  title: string;
  statusLabel: string;
  statusClassName: string;
  isDirty: boolean;
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  actions: ReactNode;
  alert?: ReactNode;
};

export default function StudioHeader({
  title,
  statusLabel,
  statusClassName,
  isDirty,
  mode,
  onModeChange,
  actions,
  alert,
}: StudioHeaderProps) {
  const { t } = useTranslation("onboardingForms");
  const modes: Array<{ value: StudioMode; label: string }> = [
    { value: "setup", label: t("studio.tabs.setup") },
    { value: "builder", label: t("studio.tabs.builder") },
    { value: "preview", label: t("studio.tabs.preview") },
  ];

  return (
    <div className="sticky top-0 z-40 -mx-1 border-b border-[#dde9e3] bg-white/95 px-1 pb-3 pt-2 backdrop-blur">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <a
            href="/onboarding-forms"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#52736a] transition hover:text-[#1f6a58]"
          >
            <span aria-hidden="true" className="text-lg leading-none">&larr;</span>
            {t("builder.backToForms")}
          </a>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-bold text-[#06201c]">{title}</h1>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClassName}`}>
              {statusLabel}
            </span>
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7f9d94]">
                <span className="h-2 w-2 rounded-full bg-[#d97706]" aria-hidden="true" />
                {t("studio.unsaved")}
              </span>
            ) : null}
          </div>
        </div>

        <div
          role="tablist"
          aria-label={t("studio.tabs.label")}
          className="flex w-fit shrink-0 rounded-xl border border-[#d7e5df] bg-[#f7faf8] p-1"
        >
          {modes.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={mode === item.value}
              onClick={() => onModeChange(item.value)}
              className={`h-9 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition ${
                mode === item.value
                  ? "bg-white text-[#1f6a58] shadow-sm"
                  : "text-[#6b7f79] hover:text-[#06201c]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">{actions}</div>
      </div>
      {alert ? <div className="mt-3">{alert}</div> : null}
    </div>
  );
}
