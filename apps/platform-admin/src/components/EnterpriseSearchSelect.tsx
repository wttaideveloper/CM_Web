"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePlatformEnterpriseTenants } from "@ihp/platform-enterprises";

/** Props for the searchable enterprise selector used by platform commerce screens. */
export interface EnterpriseSearchSelectProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  loadingText?: string;
  loadErrorText?: string;
  noResultsText?: string;
  manualIdOptionText?: string;
}

/** Searchable combobox for selecting an enterprise by name or ID. */
export default function EnterpriseSearchSelect({
  value,
  onChange,
  label = "Enterprise",
  placeholder = "Search by name or ID",
  loadingText = "Loading enterprises...",
  loadErrorText = "Enterprise list unavailable. Type a tenant ID manually.",
  noResultsText = "No matching enterprises",
  manualIdOptionText = "Use as tenant ID",
}: EnterpriseSearchSelectProps) {
  const tenantsQuery = usePlatformEnterpriseTenants();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const tenants = useMemo(() => tenantsQuery.data?.items ?? [], [tenantsQuery.data]);

  const selectedName = useMemo(() => {
    const match = tenants.find((t) => t.id === value);
    return match ? match.name : "";
  }, [tenants, value]);

  const displayValue = open ? query : (selectedName ? `${selectedName}` : value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t) => t.name.toLowerCase().includes(q) || t.id.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
    );
  }, [tenants, query]);
  const options = useMemo(() => [{ id: "", name: "All enterprises" }, ...filtered], [filtered]);
  const manualIdValue = query.trim();
  const isKnownEnterprise = tenants.some((tenant) =>
    tenant.id.toLowerCase() === manualIdValue.toLowerCase()
      || tenant.name.toLowerCase() === manualIdValue.toLowerCase(),
  );
  const hasManualIdOption = Boolean(manualIdValue) && !isKnownEnterprise;
  const optionCount = options.length + (hasManualIdOption ? 1 : 0);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
        setHighlight(-1);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectOption = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      const firstMatchIndex = query.trim() ? (filtered.length ? 1 : options.length) : 0;
      setHighlight((current) => current < firstMatchIndex ? firstMatchIndex : Math.min(current + 1, optionCount - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      const firstMatchIndex = query.trim() ? (filtered.length ? 1 : options.length) : 0;
      setHighlight((current) => current < 0 ? optionCount - 1 : Math.max(current - 1, firstMatchIndex));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const defaultIndex = query.trim() ? (filtered.length ? 1 : options.length) : 0;
      const selectedIndex = highlight < 0 ? defaultIndex : highlight;
      const opt = options[selectedIndex];
      if (opt) selectOption(opt.id);
      else if (hasManualIdOption && selectedIndex === options.length) selectOption(manualIdValue);
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
      setHighlight(-1);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <label className="text-sm font-semibold text-[#31594d]">
        {label}
        <input
          ref={inputRef}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={open && highlight >= 0 && highlight < optionCount ? `${listboxId}-option-${highlight}` : undefined}
          type="text"
          value={displayValue}
          placeholder={tenantsQuery.isPending ? loadingText : placeholder}
          onChange={(e) => {
            const nextQuery = e.target.value;
            setQuery(nextQuery);
            setOpen(true);
            setHighlight(-1);
            if (!nextQuery) onChange("");
          }}
          onFocus={() => { setOpen(true); setQuery(""); setHighlight(-1); }}
          onKeyDown={handleKeyDown}
          className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 font-normal text-[#06201c] outline-none focus:border-[#1f6a58] focus-visible:ring-2 focus-visible:ring-[#bce8d1]"
        />
      </label>
      <div id={listboxId} role="listbox" aria-label={`${label} options`} hidden={!open} className="absolute z-[60] mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-[#d7e5df] bg-white shadow-lg">
          {tenantsQuery.isPending ? <p role="status" className="px-3 py-2 text-sm text-[#52736a]">{loadingText}</p> : null}
          {tenantsQuery.isError ? <p role="status" className="px-3 py-2 text-sm text-[#52736a]">{loadErrorText}</p> : null}
          {!tenantsQuery.isPending && !tenantsQuery.isError && query.trim() && filtered.length === 0 ? <p role="status" className="px-3 py-2 text-sm text-[#52736a]">{noResultsText}</p> : null}
          {options.map((opt, i) => (
              <button
                id={`${listboxId}-option-${i}`}
                key={opt.id || "all"}
                type="button"
                role="option"
                aria-selected={opt.id === value}
                onClick={() => selectOption(opt.id)}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-[#f4faf7] ${i === highlight ? "bg-[#f4faf7]" : ""} ${opt.id === value ? "font-semibold text-[#1f6a58]" : "text-[#06201c]"}`}
              >
                <span>{opt.name}</span>
                {opt.id ? <span className="ml-2 font-mono text-xs text-[#52736a]">{opt.id.slice(0, 8)}…{opt.id.slice(-4)}</span> : null}
              </button>
          ))}
          {hasManualIdOption ? (
            <button
              id={`${listboxId}-option-${options.length}`}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => selectOption(manualIdValue)}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[#f4faf7] ${options.length === highlight ? "bg-[#f4faf7]" : ""} text-[#06201c]`}
            >
              <span>{manualIdOptionText}:</span>
              <code className="truncate font-mono text-xs">{manualIdValue}</code>
            </button>
          ) : null}
      </div>
    </div>
  );
}

