"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";

/** Option used by the Enterprise finance searchable selectors. */
export interface EnterpriseSelectOption {
  value: string;
  label: string;
  keywords?: readonly string[];
}

/** Searchable and keyboard-accessible selector for enterprise finance forms. */
export default function EnterpriseSearchableSelectField({
  value,
  options,
  placeholder,
  onChange,
  descriptionId,
}: {
  value: string;
  options: readonly EnterpriseSelectOption[];
  placeholder: string;
  onChange: (value: string) => void;
  descriptionId?: string;
}) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((option) => option.value === value);
  const filtered = options.filter((option) => [option.label, option.value, ...(option.keywords ?? [])]
    .some((text) => text.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())));

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
    setSearch("");
    setActiveIndex(-1);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      setSearch("");
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.max(0, Math.min(filtered.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))));
    } else if (event.key === "Enter" && open && filtered[activeIndex]) {
      event.preventDefault();
      choose(filtered[activeIndex].value);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        <input role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-describedby={descriptionId} value={open ? search : selected?.label ?? value} placeholder={placeholder} onFocus={() => { setOpen(true); setSearch(""); setActiveIndex(-1); }} onChange={(event) => { setSearch(event.target.value); setOpen(true); setActiveIndex(-1); if (!event.target.value) onChange(""); }} onKeyDown={handleKeyDown} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 pr-9 text-sm text-[#06201c] outline-none focus:border-[#1f6a58] focus:ring-2 focus:ring-[#bce8d1]" />
        {value ? <button type="button" aria-label={t("clearSelection")} onPointerDown={(event) => event.preventDefault()} onClick={() => choose("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-sm text-[#52736a]">×</button> : null}
      </div>
      <div id={listId} role="listbox" hidden={!open} className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
        {filtered.map((option, index) => <button key={option.value} type="button" role="option" aria-selected={option.value === value} onClick={() => choose(option.value)} className={`w-full px-3 py-2 text-left text-sm hover:bg-[#f4faf7] ${index === activeIndex ? "bg-[#f4faf7]" : ""}`}>{option.label}</button>)}
        {filtered.length === 0 ? <p role="status" className="px-3 py-2 text-sm text-[#52736a]">{t("noMatchingOptions")}</p> : null}
      </div>
    </div>
  );
}
