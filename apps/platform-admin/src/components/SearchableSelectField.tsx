"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";

/** A selectable option with a backend value and searchable display text. */
export interface SearchableSelectOption {
  value: string;
  label: string;
  keywords?: readonly string[];
}

/** Props for an accessible, controlled searchable select field. */
export interface SearchableSelectFieldProps {
  value: string;
  options: readonly SearchableSelectOption[];
  onChange: (value: string) => void;
  placeholder: string;
  allowCustomValue?: boolean;
  disabled?: boolean;
  /** ID of the helper text that describes this selector. */
  descriptionId?: string;
  /** HTML id used to associate an external label with the input. */
  id?: string;
  /** Accessible name for selectors without an associated HTML label. */
  ariaLabel?: string;
}

/** Renders a keyboard-operable searchable selector with optional custom values. */
export default function SearchableSelectField({
  value,
  options,
  onChange,
  placeholder,
  allowCustomValue = false,
  disabled = false,
  descriptionId,
  id,
  ariaLabel,
}: SearchableSelectFieldProps) {
  const { t } = useTranslation("platformTaxRules");
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();
  const selectedOption = options.find((option) => option.value === value);
  const filteredOptions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return options;
    return options.filter((option) =>
      [option.label, option.value, ...(option.keywords ?? [])]
        .some((text) => text.toLocaleLowerCase().includes(query)),
    );
  }, [options, search]);
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const hasExactMatch = options.some((option) =>
    [option.value, option.label].some((text) => text.toLocaleLowerCase() === normalizedSearch),
  );
  const showCustomOption = allowCustomValue && Boolean(normalizedSearch) && !hasExactMatch;
  const optionCount = filteredOptions.length + (showCustomOption ? 1 : 0);

  useEffect(() => {
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, []);

  const chooseValue = (nextValue: string) => {
    onChange(nextValue);
    setIsOpen(false);
    setSearch("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
      setSearch("");
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setIsOpen(true);
      if (optionCount > 0) {
        setActiveIndex((current) => {
          if (current < 0) return event.key === "ArrowDown" ? 0 : optionCount - 1;
          return event.key === "ArrowDown"
            ? Math.min(current + 1, optionCount - 1)
            : Math.max(current - 1, 0);
        });
      }
      return;
    }
    if (event.key === "Enter" && isOpen) {
      event.preventDefault();
      if (activeIndex >= 0 && activeIndex < filteredOptions.length) {
        const option = filteredOptions[activeIndex];
        if (option) chooseValue(option.value);
      } else if (activeIndex < 0 && filteredOptions[0]) {
        chooseValue(filteredOptions[0].value);
      } else if (showCustomOption && activeIndex === filteredOptions.length) {
        chooseValue(search.trim());
      }
    }
  };

  const clearSelection = () => {
    chooseValue("");
    setIsOpen(true);
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={isOpen && activeIndex >= 0 && activeIndex < optionCount ? `${listboxId}-option-${activeIndex}` : undefined}
          aria-describedby={descriptionId}
          value={isOpen ? search : selectedOption?.label ?? value}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={() => {
            setSearch("");
            setActiveIndex(-1);
            setIsOpen(true);
          }}
          onChange={(event) => {
            setSearch(event.target.value);
            setActiveIndex(-1);
            setIsOpen(true);
            if (!event.target.value) onChange("");
          }}
          onKeyDown={handleKeyDown}
          className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 pr-10 text-sm text-[#06201c] outline-none focus:border-[#1f6a58] focus:ring-2 focus:ring-[#bce8d1] disabled:cursor-not-allowed disabled:bg-slate-50"
        />
        {value ? (
          <button
            type="button"
            aria-label={t("clearSelection")}
            disabled={disabled}
            onPointerDown={(event) => event.preventDefault()}
            onClick={clearSelection}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-sm text-[#52736a] hover:bg-[#f4faf7] disabled:cursor-not-allowed"
          >
            ×
          </button>
        ) : null}
      </div>
      <div
        id={listboxId}
        role="listbox"
        aria-label={t("options")}
        hidden={!isOpen}
        className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
      >
        {filteredOptions.map((option, index) => (
          <button
            id={`${listboxId}-option-${index}`}
            key={option.value}
            type="button"
            role="option"
            aria-selected={option.value === value}
            onClick={() => chooseValue(option.value)}
            className={`w-full px-3 py-2 text-left text-sm hover:bg-[#f4faf7] ${index === activeIndex ? "bg-[#f4faf7]" : ""} ${option.value === value ? "font-semibold text-[#1f6a58]" : "text-[#06201c]"}`}
          >
            {option.label}
          </button>
        ))}
        {showCustomOption ? (
          <button
            id={`${listboxId}-option-${filteredOptions.length}`}
            type="button"
            role="option"
            aria-selected={false}
            onClick={() => chooseValue(search.trim())}
            className={`w-full px-3 py-2 text-left text-sm text-[#31594d] hover:bg-[#f4faf7] ${activeIndex === filteredOptions.length ? "bg-[#f4faf7]" : ""}`}
          >
            {t("useCustomValue", { value: search.trim() })}
          </button>
        ) : null}
        {optionCount === 0 ? <p role="status" className="px-3 py-2 text-sm text-[#52736a]">{t("noOptions")}</p> : null}
      </div>
    </div>
  );
}
