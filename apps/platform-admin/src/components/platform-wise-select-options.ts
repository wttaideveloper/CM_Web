"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getSupportedCurrencies } from "@ihp/commerce";

import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import type { SearchableSelectOption } from "./SearchableSelectField";
import { getCountrySearchOptions } from "./tax-jurisdiction-options";

/** Loads the Commerce-supported currency catalog and reuses the platform country catalog for Wise selectors. */
export function usePlatformWiseSelectOptions() {
  const currenciesQuery = useQuery({
    queryKey: ["platform-commerce", "currencies", "supported"],
    queryFn: () => getSupportedCurrencies(platformCommerceRequest),
    retry: false,
    staleTime: 60_000,
  });
  const currencyOptions = useMemo<SearchableSelectOption[]>(() =>
    (currenciesQuery.data?.items ?? [])
      .filter((currency) => currency.is_active)
      .map((currency) => ({
        value: currency.code,
        label: `${currency.code} — ${currency.name}`,
        keywords: [currency.name],
      })),
  [currenciesQuery.data?.items]);
  const countryOptions = useMemo<SearchableSelectOption[]>(() => getCountrySearchOptions(), []);

  return { currenciesQuery, currencyOptions, countryOptions };
}
