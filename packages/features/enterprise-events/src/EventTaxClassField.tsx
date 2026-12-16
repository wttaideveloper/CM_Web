"use client";

import { useQuery } from "@tanstack/react-query";
import { getTaxClassCatalog } from "@ihp/commerce";

const INPUT_CLASS = "mt-1.5 h-10 w-full min-w-0 max-w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3 text-sm font-normal text-[#06201c] outline-none focus:border-[#1f6a58]";

/** Props for the Event tax-class selector. */
export interface EventTaxClassFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  required?: boolean;
  paid?: boolean;
  disabled?: boolean;
  error?: string;
}

/** Renders the backend-backed Tax class selector for paid Events. */
export default function EventTaxClassField({
  value,
  onChange,
  label = "Tax class",
  required = false,
  paid = true,
  disabled = false,
  error,
}: EventTaxClassFieldProps) {
  const taxClassesQuery = useQuery({
    queryKey: ["commerce-tax-class-catalog"],
    queryFn: () => getTaxClassCatalog(),
    retry: false,
    staleTime: 30_000,
  });
  const options = taxClassesQuery.data?.items ?? [];
  const isRequired = required || (paid && taxClassesQuery.data?.require_tax_class === true);

  return (
    <label className="block text-sm font-semibold text-[#06201c]">
      {label}{isRequired ? " *" : ""}
      <select
        id="event-field-tax-class"
        value={value}
        disabled={disabled || taxClassesQuery.isPending || taxClassesQuery.isError}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT_CLASS}
      >
        <option value="">Select tax class</option>
        {value && !options.some((option) => option.code === value) ? <option value={value}>Previously selected class unavailable</option> : null}
        {options.map((option) => <option key={option.code} value={option.code}>{option.name}</option>)}
      </select>
      {taxClassesQuery.isPending ? <p role="status" className="mt-1 text-xs font-normal text-[#52736a]">Loading tax classes...</p> : null}
      {taxClassesQuery.isError ? <p role="alert" className="mt-1 text-xs font-normal text-[#b42318]">Tax classes couldn't be loaded. <button type="button" onClick={() => void taxClassesQuery.refetch()} className="underline">Try again</button></p> : null}
      {error ? <p role="alert" className="mt-1 text-xs font-normal text-[#b42318]">{error}</p> : null}
    </label>
  );
}
