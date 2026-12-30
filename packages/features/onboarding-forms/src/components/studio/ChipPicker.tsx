"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";

export type ChipOption = {
  value: string;
  label: string;
};

type ChipPickerProps = {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  placeholder: string;
  kind: "professions" | "countries" | "specialties" | "domains" | "pillars";
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readChipOptions(body: unknown, kind: "professions" | "countries"): ChipOption[] {
  if (!Array.isArray(body)) return [];
  return body.flatMap((item) => {
    if (!isRecord(item)) return [];
    const code = typeof item.code === "string"
      ? item.code
      : kind === "countries" && typeof item.iso2 === "string"
        ? item.iso2
        : null;
    const label = typeof item.label === "string"
      ? item.label
      : typeof item.name === "string"
        ? item.name
        : code;
    return code && label ? [{ value: code, label }] : [];
  });
}

/** Provides searchable chip entry for one selective-assignment criterion. */
export default function ChipPicker({
  label,
  value,
  onChange,
  placeholder,
  kind,
}: ChipPickerProps) {
  const { t } = useTranslation("onboardingForms");
  const [query, setQuery] = useState("");
  const [lookupOptions, setLookupOptions] = useState<ChipOption[]>([]);
  const [lookupFailed, setLookupFailed] = useState(false);
  const usesLookup = kind === "professions" || kind === "countries";

  useEffect(() => {
    let cancelled = false;
    if (kind !== "professions" && kind !== "countries") return () => undefined;

    const lookupUrl = kind === "professions"
      ? "/api/platform-super-admin/physicians/professions?include_inactive=true"
      : "/api/platform-super-admin/physicians/countries?include_inactive=true";

    void fetch(lookupUrl, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Assignment lookup failed.");
        return response.json();
      })
      .then((body: unknown) => {
        if (cancelled) return;
        if (!Array.isArray(body)) {
          setLookupFailed(true);
          return;
        }
        setLookupFailed(false);
        const remoteOptions = readChipOptions(body, kind);
        if (body.length > 0 && remoteOptions.length === 0) {
          setLookupFailed(true);
          return;
        }
        setLookupOptions(remoteOptions);
      })
      .catch(() => {
        if (!cancelled) setLookupFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [kind, usesLookup]);

  const options = useMemo(() => lookupOptions.filter((option) =>
    `${option.label} ${option.value}`.toLowerCase().includes(query.trim().toLowerCase()),
  ), [lookupOptions, query]);

  function addChip(option: ChipOption) {
    if (!value.includes(option.value)) onChange([...value, option.value]);
    setQuery("");
  }

  function addCustomChip() {
    const nextValue = query.trim();
    if (!nextValue) return;
    if (!value.includes(nextValue)) onChange([...value, nextValue]);
    setQuery("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addCustomChip();
    }
  }

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{label}</p>
      <div className="mt-2 flex min-h-11 flex-wrap items-center gap-2 rounded-xl border border-[#d7e5df] bg-white px-2.5 py-2 focus-within:border-[#1f6a58]">
        {value.map((item) => (
          <span key={item} className="inline-flex items-center gap-1 rounded-full bg-[#e8f6ee] px-2.5 py-1 text-xs font-bold text-[#1f6a58]">
            {lookupOptions.find((option) => option.value === item)?.label ?? item}
            <button
              type="button"
              onClick={() => onChange(value.filter((existing) => existing !== item))}
              className="ml-0.5 h-4 w-4 rounded-full text-[#52736a] hover:bg-[#d4e8dc]"
              aria-label={t("studio.removeChip", { value: item })}
            >
              &times;
            </button>
          </span>
        ))}
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-w-[160px] flex-1 border-0 bg-transparent px-1 text-sm text-[#06201c] outline-none"
        />
      </div>
      {lookupFailed ? (
        <p role="status" className="mt-1.5 text-xs font-medium text-[#8a5a00]">{t("governance.lookupUnavailable")}</p>
      ) : null}
      {query.trim() ? (
        <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-[#e1ebe6] bg-white p-1 shadow-sm">
          {options.slice(0, 8).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => addChip(option)}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f4faf7]"
            >
              <span className="font-semibold text-[#06201c]">{option.label}</span>
              <span className="font-mono text-xs text-[#7f9d94]">{option.value}</span>
            </button>
          ))}
          {options.length === 0 ? (
            <button type="button" onClick={addCustomChip} className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">
              {t("studio.addChip", { value: query.trim() })}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
