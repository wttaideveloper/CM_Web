"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslation } from "react-i18next";

import { fieldTypeLabel } from "../../lib/builder.helpers";
import type { BuilderField } from "../../types/builder.types";
import FieldTypeIcon from "./FieldTypeIcon";

/**
 * Sortable field row inside a section card.
 * Matches Training Form Configuration's compact `FieldRow` when `showStudioDetails` is enabled.
 */
export default function SortableFieldCard({
  field,
  onEdit,
  onDelete,
  onToggleRequired,
  isSelected = false,
  showStudioDetails = false,
}: {
  field: BuilderField;
  onEdit: () => void;
  onDelete: () => void;
  onToggleRequired: () => void;
  isSelected?: boolean;
  showStudioDetails?: boolean;
}) {
  const { t } = useTranslation("onboardingForms");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const sourceBadge = field.source === "core" ? t("studio.coreBadge") : t("studio.customBadge");
  const friendlyType = t(`fields.fieldTypes.${field.field_type}`, {
    defaultValue: fieldTypeLabel(field.field_type),
  });

  if (showStudioDetails) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        data-inspector-trigger="true"
        onClick={onEdit}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-left transition ${
          isSelected
            ? "border-[#1f6a58] bg-[#e9f4ee]"
            : "border-[#edf3f0] bg-white hover:border-[#b9d4c8]"
        } ${isDragging ? "opacity-70" : ""}`}
      >
        <button
          type="button"
          onClick={(event) => event.stopPropagation()}
          aria-label={`Drag ${field.label}`}
          title="Drag to reorder fields"
          className="cursor-grab touch-none text-[#8ca69e] active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <span aria-hidden="true" className="select-none text-base leading-none">⠿</span>
        </button>

        <div className="min-w-0 flex-1 text-left">
          <span className="block truncate text-sm font-semibold text-[#06201c]">{field.label}</span>
          <span className="block text-xs text-[#52736a]">
            {friendlyType} · {field.required ? t("studio.requiredLabel") : t("studio.optionalLabel")}
          </span>
          <span className="mt-1 block text-[11px] text-[#7f9d94]">{t("studio.fieldSelectHint")}</span>
        </div>

        <span className="shrink-0 rounded-full bg-[#eef6f2] px-2 py-0.5 text-[10px] font-bold uppercase text-[#176347]">
          {sourceBadge}
        </span>

        <button
          type="button"
          data-inspector-trigger="true"
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          aria-label={`Edit ${field.label || "field"}`}
          title={`Edit ${field.label || "field"}`}
          className="shrink-0 rounded-lg px-2 py-1 text-sm font-bold text-[#1f6a58] transition hover:bg-[#eef6f2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58]"
        >
          ✎
        </button>
      </div>
    );
  }

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`rounded-2xl border px-4 py-3 transition hover:border-[#c6ddd3] ${
        isSelected ? "border-[#1f6a58] bg-[#f3f8f6] ring-1 ring-[#1f6a58]" : "border-[#e6eeea] bg-[#fbfdfc]"
      } ${isDragging ? "opacity-70" : ""}`}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#6c877f]"
          aria-label={`Drag ${field.label}`}
          {...attributes}
          {...listeners}
        >
          <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none">
            <path
              d="M8 6h.01M16 6h.01M8 12h.01M16 12h.01M8 18h.01M16 18h.01"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <FieldTypeIcon fieldType={field.field_type} />
          <div className="min-w-0">
            <h4 className="truncate text-sm font-bold text-[#06201c]">{field.label}</h4>
            <p className="mt-0.5 text-xs text-[#7f9d94]">{friendlyType}</p>
          </div>
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleRequired}
            className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${
              field.required ? "bg-[#ffe4e7] text-[#d92d20]" : "bg-[#f1ecff] text-[#6d5bd0]"
            }`}
          >
            {field.required ? t("studio.requiredLabel") : t("studio.optionalLabel")}
          </button>
          {!field.locked ? (
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete ${field.label || "field"}`}
              className="rounded-full p-2 text-sm font-semibold text-[#b42318] hover:bg-[#fff5f5]"
            >
              ×
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
