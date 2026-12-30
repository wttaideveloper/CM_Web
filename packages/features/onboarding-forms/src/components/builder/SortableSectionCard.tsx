"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslation } from "react-i18next";

import type { BuilderSection } from "../../types/builder.types";

/**
 * Sortable section container used in the onboarding form builder canvas.
 * Matches Training Form Configuration's `SectionCard` with `•••` menu when `showStudioDetails` is enabled.
 */
export default function SortableSectionCard({
  section,
  isActive,
  onSelect,
  onDelete,
  onDuplicate,
  sectionNumber,
  showStudioDetails = false,
  children,
}: {
  section: BuilderSection;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDuplicate?: () => void;
  sectionNumber?: number;
  showStudioDetails?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation("onboardingForms");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: section.id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const containsLockedFields = section.fields.some((field) => field.locked);
  const menuRef = useRef<HTMLDetailsElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!showStudioDetails) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [showStudioDetails]);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`w-full rounded-2xl border bg-white text-left shadow-sm transition ${
        isActive ? "border-[#1f6a58] ring-2 ring-[#d6eee2]" : "border-[#dfe9e4]"
      } ${isDragging ? "opacity-70" : ""}`}
    >
      <div className="flex items-start gap-3 border-b border-[#edf3f0] px-4 py-3">
        <button
          type="button"
          className="mt-1 flex h-6 w-6 shrink-0 cursor-grab items-center justify-center rounded text-[#8ca69e] active:cursor-grabbing"
          aria-label={`Drag ${section.title}`}
          onClick={(event) => event.stopPropagation()}
          {...attributes}
          {...listeners}
        >
          <span aria-hidden="true" className="select-none text-base leading-none">⠿</span>
        </button>

        <button
          type="button"
          data-inspector-trigger="true"
          onClick={onSelect}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#06201c]">
              {typeof sectionNumber === "number" ? `${t("studio.sectionNumber", { number: sectionNumber })} ` : ""}
              {section.title}
            </span>
            {showStudioDetails ? (
              <span className="rounded-full bg-[#e8f6ee] px-2 py-0.5 text-[10px] font-bold uppercase text-[#176347]">
                {t("studio.enabled")}
              </span>
            ) : null}
          </div>
          <span className="mt-1 block text-xs text-[#7f9d94]">{section.fields.length} field(s)</span>
          {showStudioDetails ? (
            <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
              {t("studio.sectionSelectHint")}
            </span>
          ) : null}
        </button>

        {showStudioDetails ? (
          <details
            ref={menuRef}
            open={menuOpen}
            onToggle={(event) => setMenuOpen(event.currentTarget.open)}
            onPointerDown={(event) => event.stopPropagation()}
            className="relative shrink-0"
          >
            <summary
              aria-label={t("studio.moreActions")}
              title="Open section actions"
              className="cursor-pointer list-none rounded-lg border border-[#dfe9e4] px-2 py-1 text-[#52736a] hover:bg-[#f4faf7]"
            >
              •••
            </summary>
            <div className="absolute right-0 z-20 mt-1 w-40 rounded-xl border border-[#dfe9e4] bg-white p-1 shadow-lg">
              <button
                type="button"
                data-inspector-trigger="true"
                onClick={() => {
                  setMenuOpen(false);
                  onSelect();
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f4faf7]"
              >
                Edit section
              </button>
              {onDuplicate ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDuplicate();
                  }}
                  className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f4faf7]"
                >
                  {t("studio.duplicateSection")}
                </button>
              ) : null}
              {!containsLockedFields ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete();
                  }}
                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-[#b42318] hover:bg-[#fff5f4]"
                >
                  Delete
                </button>
              ) : null}
            </div>
          </details>
        ) : !containsLockedFields ? (
          <button
            type="button"
            aria-label={`Delete ${section.title}`}
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            className="rounded-full p-2 text-sm font-semibold text-[#b42318] hover:bg-[#fff5f5]"
          >
            ×
          </button>
        ) : null}
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  );
}
