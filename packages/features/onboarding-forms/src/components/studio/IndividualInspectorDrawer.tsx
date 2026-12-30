"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import type { CoreFieldMetadata, FieldType } from "../../types/onboarding-form.types";
import type { BuilderOption } from "../../types/builder.types";
import { fieldTypeLabel, joinOptions, parseOptions, slugifyFieldKey, supportsOptions } from "../../lib/builder.helpers";
import { STANDARD_INDIVIDUAL_FIELDS } from "../../lib/individual-core-fields";
import AdvancedFieldSettings, { type AdvancedFieldDraft } from "../builder/AdvancedFieldSettings";
import FieldTypeIcon from "../builder/FieldTypeIcon";
import OptionRowEditor from "./OptionRowEditor";

export type InspectorMode = "none" | "add-field" | "edit-section" | "edit-field";

export type InspectorSectionValue = {
  id: string;
  title: string;
  description?: string;
  enabled?: boolean;
  contentVisibility?: "published" | "admin_only";
  fieldCount: number;
};

export type InspectorFieldDraft = {
  id: string;
  label: string;
  field_key: string;
  field_type: FieldType;
  placeholder: string;
  help_text: string;
  required: boolean;
  visible: boolean;
  locked?: boolean;
  optionsText: string;
  optionItems: BuilderOption[];
  source: "core" | "custom";
  core_key: string;
  validation: AdvancedFieldDraft["validation"];
  frontendSettings: AdvancedFieldDraft["frontendSettings"];
};

const SELECT_CLASS =
  "mt-1 h-10 w-full rounded-lg border border-[#cfe0d8] bg-white px-3 py-1.5 text-sm leading-5 text-[#06201c] outline-none focus:border-[#1f6a58]";

/**
 * Docked right-hand inspector drawer matching the Training Form Configuration UX:
 * supports `add-field` (Core/Custom segmented picker), `edit-section`, and `edit-field`
 * with a sticky Cancel/Save footer.
 */
export default function IndividualInspectorDrawer({
  open,
  mode,
  onClose,
  sectionName,
  coreFields,
  existingFieldLocations,
  availableFieldTypes,
  sectionDraft,
  onSectionDraftChange,
  onSaveSection,
  fieldDraft,
  onFieldDraftChange,
  onSaveField,
  onRemoveField,
  onAddCoreField,
  onAddCustomField,
}: {
  open: boolean;
  mode: InspectorMode;
  onClose: () => void;
  sectionName: string;
  coreFields: CoreFieldMetadata[];
  existingFieldLocations: Map<string, { sectionId: string; sectionTitle: string }>;
  availableFieldTypes: readonly FieldType[];
  sectionDraft: InspectorSectionValue | null;
  onSectionDraftChange: (patch: Partial<InspectorSectionValue>) => void;
  onSaveSection: () => void;
  fieldDraft: InspectorFieldDraft | null;
  onFieldDraftChange: (patch: Partial<InspectorFieldDraft>) => void;
  onSaveField: () => void;
  onRemoveField: () => void;
  onAddCoreField: (coreKey: string) => void;
  onAddCustomField: (input: { label: string; field_type: FieldType; required: boolean }) => void;
}) {
  const { t } = useTranslation("onboardingForms");
  const drawerRef = useRef<HTMLElement>(null);
  const [pickerSource, setPickerSource] = useState<"core" | "custom">("core");
  const [coreSearch, setCoreSearch] = useState("");
  const [customLabel, setCustomLabel] = useState("");
  const [customType, setCustomType] = useState<FieldType>("text");
  const [customRequired, setCustomRequired] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (target instanceof Element && target.closest('[data-inspector-trigger="true"]')) return;
      if (!drawerRef.current?.contains(target)) onClose();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, open]);

  const filteredCoreFields = useMemo(() => {
    const q = coreSearch.trim().toLowerCase();
    return coreFields.filter((item) => {
      if (!q) return true;
      return `${item.label ?? ""} ${item.core_key}`.toLowerCase().includes(q);
    });
  }, [coreFields, coreSearch]);

  if (!open || mode === "none" || typeof document === "undefined") return null;

  const title =
    mode === "edit-section"
      ? "Edit Section"
      : mode === "edit-field"
        ? t("studio.editField")
        : t("studio.addField");

  let body: ReactNode = null;

  if (mode === "add-field") {
    body = (
      <div className="rounded-xl border border-[#dfe9e4] bg-white p-4">
        <p className="text-sm font-semibold text-[#355a51]">
          Section: <span className="text-[#06201c]">{sectionName}</span>
        </p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setPickerSource("core")}
            className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition ${
              pickerSource === "core" ? "bg-[#1f6a58] text-white" : "bg-[#eef6f2] text-[#1f6a58]"
            }`}
          >
            Core
          </button>
          <button
            type="button"
            onClick={() => setPickerSource("custom")}
            className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition ${
              pickerSource === "custom" ? "bg-[#1f6a58] text-white" : "bg-[#eef6f2] text-[#1f6a58]"
            }`}
          >
            Custom
          </button>
        </div>

        {pickerSource === "core" ? (
          <>
            <input
              value={coreSearch}
              onChange={(event) => setCoreSearch(event.target.value)}
              placeholder="Search core fields"
              aria-label="Search core fields"
              className="mt-4 h-10 w-full rounded-lg border border-[#cfe0d8] bg-white px-3 text-sm text-[#06201c] outline-none focus:border-[#1f6a58]"
            />
            <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {filteredCoreFields.length > 0 ? (
                filteredCoreFields.map((item) => {
                  const location = existingFieldLocations.get(item.core_key);
                  const seed = STANDARD_INDIVIDUAL_FIELDS.find((f) => f.core_key === item.core_key);
                  return (
                    <button
                      key={item.core_key}
                      type="button"
                      onClick={() => {
                        onAddCoreField(item.core_key);
                        setCoreSearch("");
                      }}
                      className="block w-full rounded-lg border border-[#edf3f0] px-3 py-2.5 text-left text-sm font-semibold text-[#06201c] transition hover:border-[#b9d4c8] hover:bg-[#f4faf7]"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span>{item.label ?? seed?.label ?? item.core_key}</span>
                        <span className="rounded-full bg-[#eef6f2] px-2 py-0.5 text-[10px] font-bold uppercase text-[#176347]">
                          {t(`fields.fieldTypes.${(item.renderer ?? seed?.field_type ?? "text") as FieldType}`, {
                            defaultValue: item.renderer ?? "text",
                          })}
                        </span>
                      </span>
                      {location ? (
                        <span className="mt-1 block text-xs font-normal text-[#52736a]">
                          In section: {location.sectionTitle}
                        </span>
                      ) : null}
                    </button>
                  );
                })
              ) : (
                <p className="py-4 text-center text-sm text-[#52736a]">No matching core fields.</p>
              )}
            </div>
          </>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block text-sm font-semibold text-[#355a51]">
              Label
              <input
                value={customLabel}
                onChange={(event) => setCustomLabel(event.target.value)}
                placeholder="Enter field label"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#cfe0d8] bg-white px-3 text-sm font-normal text-[#06201c] outline-none focus:border-[#1f6a58]"
              />
            </label>
            <label className="block text-sm font-semibold text-[#355a51]">
              Field Type
              <select
                value={customType}
                onChange={(event) => setCustomType(event.target.value as FieldType)}
                className={SELECT_CLASS}
              >
                {availableFieldTypes.map((type) => (
                  <option key={type} value={type}>
                    {t(`fields.fieldTypes.${type}`, { defaultValue: fieldTypeLabel(type) })}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-[#355a51]">
              <input
                type="checkbox"
                checked={customRequired}
                onChange={(event) => setCustomRequired(event.target.checked)}
              />
              Required
            </label>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                disabled={!customLabel.trim()}
                onClick={() => {
                  onAddCustomField({
                    label: customLabel.trim(),
                    field_type: customType,
                    required: customRequired,
                  });
                  setCustomLabel("");
                  setCustomType("text");
                  setCustomRequired(false);
                }}
                className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                Add
              </button>
              <button type="button" onClick={onClose} className="text-sm font-bold text-[#52736a]">
                Cancel
              </button>
            </div>
          </div>
        )}

        {pickerSource === "core" ? (
          <button type="button" onClick={onClose} className="mt-4 text-sm font-bold text-[#52736a]">
            Cancel
          </button>
        ) : null}
      </div>
    );
  } else if (mode === "edit-section" && sectionDraft) {
    body = (
      <>
        <article className="rounded-xl border border-[#dfe9e4] bg-white p-4">
          <h4 className="font-bold text-[#06201c]">Edit Section</h4>
          <p className="mt-2 text-xs leading-5 text-[#52736a]">
            Organize related applicant questions into a clear onboarding step.
          </p>
          <label className="mt-4 block text-sm font-semibold text-[#355a51]">
            Section title
            <input
              type="text"
              value={sectionDraft.title}
              onChange={(event) => onSectionDraftChange({ title: event.target.value })}
              placeholder="Enter section name"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#cfe0d8] px-3 text-sm font-normal text-[#06201c] outline-none focus:border-[#1f6a58]"
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-[#355a51]">
            Description
            <textarea
              value={sectionDraft.description ?? ""}
              onChange={(event) => onSectionDraftChange({ description: event.target.value })}
              placeholder="Optional guidance shown at the top of this section"
              className="mt-1.5 min-h-20 w-full rounded-lg border border-[#cfe0d8] px-3 py-2 text-sm font-normal text-[#06201c] outline-none focus:border-[#1f6a58]"
            />
          </label>
          <p className="mt-4 rounded-lg bg-[#f4faf7] p-3 text-xs text-[#52736a]">
            {sectionDraft.fieldCount} field(s) in this section
          </p>
        </article>
        <div className="fixed bottom-0 right-0 z-50 flex w-full max-w-[420px] justify-end gap-2 border-t border-[#dfe9e4] bg-[#f7fbf8] px-5 py-4 shadow-[0_-8px_18px_rgba(7,53,45,0.06)] lg:w-[400px]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#cfe0d8] bg-white px-4 py-2 text-sm font-bold text-[#1f6a58]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!sectionDraft.title.trim()}
            onClick={onSaveSection}
            className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </>
    );
  } else if (mode === "edit-field" && fieldDraft) {
    body = (
      <>
        <div className="space-y-3 rounded-xl border border-[#dfe9e4] bg-white p-4">
          <div className="flex items-center gap-3 rounded-xl border border-[#e1ebe6] bg-[#f8fbf9] p-3">
            <FieldTypeIcon fieldType={fieldDraft.field_type} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#06201c]">{fieldDraft.label || "Selected Field"}</p>
              <p className="mt-0.5 text-xs text-[#52736a]">
                {t(`fields.fieldTypes.${fieldDraft.field_type}`, { defaultValue: fieldTypeLabel(fieldDraft.field_type) })}
                {" · "}
                {fieldDraft.source === "core" ? t("studio.coreBadge") : t("studio.customBadge")}
              </p>
            </div>
          </div>

          <label className="block text-sm font-semibold text-[#355a51]">
            Label
            <input
              type="text"
              value={fieldDraft.label}
              placeholder="e.g., Full Name"
              onChange={(event) => onFieldDraftChange({ label: event.target.value })}
              className="mt-1 h-10 w-full rounded-lg border border-[#cfe0d8] bg-white px-3 text-sm font-normal text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
            />
            <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
              Question title displayed to the applicant.
            </span>
          </label>

          {fieldDraft.source === "custom" ? (
            <label className="block text-sm font-semibold text-[#355a51]">
              {t("fields.fieldKey")}
              <input
                type="text"
                value={fieldDraft.field_key}
                placeholder="e.g., clinic_website"
                onChange={(event) => onFieldDraftChange({ field_key: slugifyFieldKey(event.target.value) })}
                className="mt-1 h-10 w-full rounded-lg border border-[#cfe0d8] bg-white px-3 font-mono text-xs font-normal text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
              />
              <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
                Unique identifier used to store this custom answer.
              </span>
            </label>
          ) : null}

          <label className="block text-sm font-semibold text-[#355a51]">
            Field Type
            <select
              value={fieldDraft.field_type}
              onChange={(event) => onFieldDraftChange({ field_type: event.target.value as FieldType })}
              className={SELECT_CLASS}
            >
              {[...new Set([...availableFieldTypes, fieldDraft.field_type])].map((type) => (
                <option key={type} value={type}>
                  {t(`fields.fieldTypes.${type}`, { defaultValue: fieldTypeLabel(type) })}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
              Controls how applicants enter or upload this answer.
            </span>
          </label>

          <label className="block text-sm font-semibold text-[#355a51]">
            {t("fields.placeholder")}
            <input
              type="text"
              value={fieldDraft.placeholder}
              placeholder="e.g., Enter your response"
              onChange={(event) => onFieldDraftChange({ placeholder: event.target.value })}
              className="mt-1 h-10 w-full rounded-lg border border-[#cfe0d8] bg-white px-3 text-sm font-normal text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
            />
            <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
              Example text shown inside the empty input box.
            </span>
          </label>

          <label className="block text-sm font-semibold text-[#355a51]">
            Help Text
            <textarea
              value={fieldDraft.help_text}
              placeholder="e.g., Explain why this information is needed"
              onChange={(event) => onFieldDraftChange({ help_text: event.target.value })}
              className="mt-1 min-h-16 w-full resize-y rounded-lg border border-[#cfe0d8] bg-white px-3 py-2 text-sm font-normal text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58]"
            />
            <span className="mt-1 block text-[11px] font-normal text-[#7f9d94]">
              Short guidance shown underneath the field label.
            </span>
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-[#e1ebe6] bg-[#fbfdfc] p-2.5 text-sm font-semibold text-[#06201c]">
            <input
              type="checkbox"
              checked={fieldDraft.required}
              onChange={(event) => onFieldDraftChange({ required: event.target.checked })}
            />
            Required
          </label>

          {supportsOptions(fieldDraft.field_type) ? (
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[#355a51]">Options</p>
              <OptionRowEditor
                options={fieldDraft.optionItems}
                onChange={(options) =>
                  onFieldDraftChange({
                    optionItems: options,
                    optionsText: joinOptions(options),
                  })
                }
              />
            </div>
          ) : null}

          <AdvancedFieldSettings
            fieldType={fieldDraft.field_type}
            value={{ validation: fieldDraft.validation, frontendSettings: fieldDraft.frontendSettings }}
            onChange={(value) => onFieldDraftChange({ ...value })}
          />

          <button
            type="button"
            onClick={onRemoveField}
            className="w-full rounded-lg border border-[#f0c7c5] bg-white px-3 py-2 text-sm font-semibold text-[#b42318] transition hover:bg-[#fff5f5]"
          >
            Remove from form
          </button>
        </div>

        <div className="fixed bottom-0 right-0 z-50 flex w-full max-w-[420px] justify-end gap-2 border-t border-[#dfe9e4] bg-[#f7fbf8] px-5 py-4 shadow-[0_-8px_18px_rgba(7,53,45,0.06)] lg:w-[400px]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#cfe0d8] bg-white px-4 py-2 text-sm font-bold text-[#1f6a58]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!fieldDraft.label.trim() || !fieldDraft.field_key.trim()}
            onClick={onSaveField}
            className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </>
    );
  }

  return createPortal(
    <aside
      ref={drawerRef}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      className="form-configuration-builder-inspector fixed bottom-0 right-0 top-[72px] z-40 w-full max-w-[420px] overflow-y-auto border-l border-[#dfe9e4] bg-[#f7fbf8] p-5 pb-28 shadow-[-12px_0_30px_rgba(7,53,45,0.12)] lg:w-[400px]"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-[#52736a]">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2 py-1 text-base font-bold text-[#52736a] hover:bg-[#eaf4ef]"
          aria-label="Close inspector"
        >
          ×
        </button>
      </div>
      <div className="mt-4">{body}</div>
    </aside>,
    document.body,
  );
}
