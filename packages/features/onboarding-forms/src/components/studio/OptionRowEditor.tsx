"use client";

import type { BuilderOption } from "../../types/builder.types";
import { updateOptionLabel } from "../../lib/builder.helpers";
import { useTranslation } from "react-i18next";

type OptionRowEditorProps = {
  options: BuilderOption[];
  onChange: (options: BuilderOption[]) => void;
};

/** Edits option labels and values without overwriting a distinct saved value. */
export default function OptionRowEditor({ options, onChange }: OptionRowEditorProps) {
  const { t } = useTranslation("onboardingForms");
  function updateLabel(index: number, label: string) {
    onChange(updateOptionLabel(options, index, label));
  }

  function updateValue(index: number, value: string) {
    onChange(options.map((option, optionIndex) => optionIndex === index ? { ...option, value } : option));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= options.length) return;
    const next = [...options];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  }

  return (
    <div className="space-y-2">
      {options.map((option, index) => (
        <div key={`${option.value}-${index}`} className="rounded-xl border border-[#dfe8e3] bg-[#f9fcfa] p-2">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
            <label className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#7f9d94]">
              {t("fields.displayLabel")}
              <input
                value={option.label}
                onChange={(event) => updateLabel(index, event.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2 text-xs normal-case tracking-normal text-[#06201c]"
              />
            </label>
            <label className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#7f9d94]">
              {t("fields.savedValue")}
              <input
                value={option.value}
                onChange={(event) => updateValue(index, event.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#d7e5df] bg-white px-2 font-mono text-xs normal-case tracking-normal text-[#06201c]"
              />
            </label>
          </div>
          <div className="mt-2 flex justify-end gap-1">
            <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className="h-7 rounded-md px-2 text-xs text-[#52736a] disabled:opacity-30">{t("fields.moveUp")}</button>
            <button type="button" onClick={() => move(index, 1)} disabled={index === options.length - 1} className="h-7 rounded-md px-2 text-xs text-[#52736a] disabled:opacity-30">{t("fields.moveDown")}</button>
            <button type="button" onClick={() => onChange(options.filter((_, optionIndex) => optionIndex !== index))} className="h-7 rounded-md px-2 text-xs font-semibold text-[#b42318]">{t("fields.remove")}</button>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...options, { value: `option_${options.length + 1}`, label: `Option ${options.length + 1}` }])}
        className="h-9 w-full rounded-lg border border-dashed border-[#b7d1c5] text-xs font-bold text-[#1f6a58] hover:bg-[#f4faf7]"
      >
        + {t("fields.addOption")}
      </button>
    </div>
  );
}
