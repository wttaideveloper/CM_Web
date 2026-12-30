"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

/**
 * Renders the "Form builder guide" trigger button and accessible modal dialog
 * explaining how Individual Onboarding form sections, fields, and assignments work.
 */
export default function FormBuilderGuideModal() {
  const { t } = useTranslation("onboardingForms");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const steps = [
    {
      title: t("studio.guideStep1Title"),
      description: t("studio.guideStep1Body"),
    },
    {
      title: t("studio.guideStep2Title"),
      description: t("studio.guideStep2Body"),
    },
    {
      title: t("studio.guideStep3Title"),
      description: t("studio.guideStep3Body"),
    },
    {
      title: t("studio.guideStep4Title"),
      description: t("studio.guideStep4Body"),
    },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-2 rounded-full border border-[#cfe0d8] bg-white px-4 py-2 text-sm font-bold text-[#1f6a58] shadow-sm transition hover:bg-[#f4faf7] focus:outline-none focus:ring-2 focus:ring-[#1f6a58]"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none">
          <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 9v4m0-6h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        {t("studio.guideButton")}
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[160] flex items-center justify-center bg-[#06201c]/50 p-4"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="individual-builder-guide-title"
                aria-describedby="individual-builder-guide-description"
                className="max-h-[min(90vh,56rem)] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#dfe9e4] bg-white shadow-2xl"
              >
                <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#edf3f0] bg-white px-5 py-5 sm:px-7">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#718d84]">
                      {t("studio.guideEyebrow")}
                    </p>
                    <h2 id="individual-builder-guide-title" className="mt-1 text-xl font-bold text-[#12352e] sm:text-2xl">
                      {t("studio.guideTitle")}
                    </h2>
                    <p id="individual-builder-guide-description" className="mt-2 max-w-2xl text-sm leading-6 text-[#52736a]">
                      {t("studio.guideDescription")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={t("studio.guideClose")}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#dfe9e4] text-base font-bold text-[#52736a] hover:bg-[#f4faf7]"
                  >
                    ×
                  </button>
                </header>

                <div className="space-y-4 px-5 py-5 sm:px-7">
                  {steps.map((step, index) => (
                    <div key={step.title} className="rounded-2xl border border-[#e1ebe6] bg-[#f8fbf9] p-4">
                      <div className="flex items-start gap-3">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1f6a58] text-xs font-bold text-white">
                          {index + 1}
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-[#06201c]">{step.title}</h3>
                          <p className="mt-1 text-sm leading-6 text-[#52736a]">{step.description}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <footer className="flex justify-end border-t border-[#edf3f0] bg-[#fbfdfc] px-5 py-4 sm:px-7">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-full bg-[#1f6a58] px-5 py-2 text-sm font-bold text-white hover:bg-[#175245]"
                  >
                    {t("studio.guideDone")}
                  </button>
                </footer>
              </section>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
