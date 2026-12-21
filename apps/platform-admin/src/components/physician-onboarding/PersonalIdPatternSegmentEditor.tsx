"use client";

import { useTranslation } from "react-i18next";
import type {
  PersonalIdPatternSegment,
} from "@ihp/physician-onboarding/id-pattern";
import { PERSONAL_ID_CHARACTER_SET_OPTIONS } from "./personal-id-pattern-options";

interface PersonalIdPatternSegmentEditorProps {
  segment: PersonalIdPatternSegment;
  onChange: (changes: Partial<PersonalIdPatternSegment>) => void;
  onRemove: () => void;
}

const fieldClassName =
  "mt-1 h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] outline-none placeholder:text-[#52736a] focus:border-[#1f6a58] focus:ring-2 focus:ring-[#bce8d1]";

/** Edits one character group and its allowed length range. */
export function PersonalIdPatternSegmentEditor({
  segment,
  onChange,
  onRemove,
}: PersonalIdPatternSegmentEditorProps) {
  const { t } = useTranslation("physicianOnboarding");

  const updateLength = (value: string, field: "minLength" | "maxLength") => {
    const nextLength = Number(value);
    if (!Number.isInteger(nextLength) || nextLength < 1 || nextLength > 64) {
      return;
    }

    onChange(
      field === "minLength"
        ? {
            minLength: nextLength,
            maxLength: Math.max(nextLength, segment.maxLength),
          }
        : {
            minLength: Math.min(nextLength, segment.minLength),
            maxLength: nextLength,
          },
    );
  };

  return (
    <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
      <label className="text-xs font-semibold text-[#31594d]">
        {t("setup.patternCharactersLabel")}
        <select
          value={segment.characterSet}
          onChange={(event) => {
            const characterSet = PERSONAL_ID_CHARACTER_SET_OPTIONS.find(
              (option) => option.value === event.target.value,
            )?.value;
            if (characterSet) {
              onChange({ characterSet });
            }
          }}
          className={fieldClassName}
        >
          {PERSONAL_ID_CHARACTER_SET_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.labelKey)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-semibold text-[#31594d]">
        {t("setup.patternMinLength")}
        <input
          type="number"
          min={1}
          max={64}
          step={1}
          value={segment.minLength}
          onChange={(event) => updateLength(event.target.value, "minLength")}
          className={fieldClassName}
        />
      </label>
      <label className="text-xs font-semibold text-[#31594d]">
        {t("setup.patternMaxLength")}
        <input
          type="number"
          min={1}
          max={64}
          step={1}
          value={segment.maxLength}
          onChange={(event) => updateLength(event.target.value, "maxLength")}
          className={fieldClassName}
        />
      </label>
      <button
        type="button"
        onClick={onRemove}
        className="mb-0.5 rounded-xl border border-[#b42318] bg-white px-3 py-2 text-xs font-semibold text-[#b42318] transition hover:bg-[#fff1f0]"
      >
        {t("common.remove")}
      </button>
    </div>
  );
}
