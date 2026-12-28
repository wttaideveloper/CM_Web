"use client";

import { useMemo, useState } from "react";
import { getCountryJurisdictionOptions } from "@ihp/enterprises/jurisdiction-options";
import type { ProductKind } from "../types/product.types";

interface ProductShippingFieldsProps {
  productKind: ProductKind;
  shipsGlobally: boolean;
  shippingCountries: readonly string[];
  translate: (key: string) => string;
  onProductKindChange: (value: ProductKind) => void;
  onShipsGloballyChange: (value: boolean) => void;
  onShippingCountriesChange: (value: string[]) => void;
  countryOptions?: readonly { code: string; name: string }[];
  countryOptionsLoading?: boolean;
  countryOptionsError?: boolean;
  onRetryCountryOptions?: () => void;
}

const countryOptionsStatic = getCountryJurisdictionOptions();

/** Renders product kind and availability controls shared by physical and digital products. */
export function ProductShippingFields({
  productKind,
  shipsGlobally,
  shippingCountries,
  translate,
  onProductKindChange,
  onShipsGloballyChange,
  onShippingCountriesChange,
  countryOptions,
  countryOptionsLoading = false,
  countryOptionsError = false,
  onRetryCountryOptions,
}: ProductShippingFieldsProps) {
  const [countrySearch, setCountrySearch] = useState("");
  const effectiveCountryOptions = useMemo(() => countryOptions?.length
    ? countryOptions.map((country) => ({
        value: country.code,
        label: `${country.name} (${country.code})`,
        keywords: [country.name, country.code],
      }))
    : countryOptionsStatic.map((country) => ({
        value: country.value,
        label: country.label,
        keywords: country.keywords,
      })), [countryOptions]);
  const filteredCountries = useMemo(() => {
    const search = countrySearch.trim().toLocaleLowerCase();
    if (!search) return effectiveCountryOptions;
    return effectiveCountryOptions.filter(({ label, value, keywords }) =>
      [label, value, ...keywords].some((text) => text.toLocaleLowerCase().includes(search)),
    );
  }, [countrySearch, effectiveCountryOptions]);

  function toggleCountry(country: string, checked: boolean) {
    onShippingCountriesChange(
      checked
        ? [...new Set([...shippingCountries, country])].sort()
        : shippingCountries.filter((selected) => selected !== country),
    );
  }

  return (
    <fieldset className="rounded-xl border border-[#d7e5df] p-4 md:col-span-2">
      <legend className="px-1 text-sm font-bold text-[#06201c]">{translate("shipping.title")}</legend>
      <label className="block">
        <span className="text-sm font-semibold text-[#29483f]">{translate("shipping.productType")}</span>
        <select
          aria-label={translate("shipping.productType")}
          className="mt-1.5 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-3 text-sm text-[#06201c]"
          value={productKind}
          onChange={(event) => onProductKindChange(event.target.value as ProductKind)}
        >
          <option value="digital">{translate("shipping.digital")}</option>
          <option value="physical">{translate("shipping.physical")}</option>
        </select>
      </label>

      <div className="mt-4">
        <label className="flex items-center gap-2 text-sm font-semibold text-[#29483f]">
          <input
            type="checkbox"
            checked={shipsGlobally}
            onChange={(event) => onShipsGloballyChange(event.target.checked)}
          />
          {translate("shipping.shipsGlobally")}
        </label>
        {!shipsGlobally ? (
          <div className="mt-3">
            {countryOptionsLoading ? <p role="status" className="mb-2 text-xs text-[#52736a]">{translate("shipping.countryCatalogLoading")}</p> : null}
            {countryOptionsError ? (
              <p role="status" className="mb-2 text-xs text-[#8f3b2f]">
                {translate("shipping.countryCatalogFallback")}
                {onRetryCountryOptions ? <button type="button" onClick={onRetryCountryOptions} className="ml-2 font-semibold underline">{translate("shipping.countryCatalogRetry")}</button> : null}
              </p>
            ) : null}
            <label className="block text-sm font-semibold text-[#29483f]">
              {translate("shipping.shippingCountries")}
              <input
                type="search"
                aria-label={translate("shipping.searchCountries")}
                placeholder={translate("shipping.searchCountries")}
                value={countrySearch}
                onChange={(event) => setCountrySearch(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#d7e5df] bg-[#f9fcfa] px-3.5 py-2.5 text-sm"
              />
            </label>
            <div
              aria-label={translate("shipping.shippingCountries")}
              className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-[#d7e5df] p-2"
            >
              {filteredCountries.map(({ value, label }) => (
                <label key={value} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={shippingCountries.includes(value)}
                    onChange={(event) => toggleCountry(value, event.target.checked)}
                  />
                  {label}
                </label>
              ))}
              {filteredCountries.length === 0 ? (
                <p className="px-2 py-1.5 text-sm text-[#52736a]">{translate("shipping.noCountriesFound")}</p>
              ) : null}
            </div>
            <p className="mt-1.5 text-xs text-[#52736a]">
              {translate("shipping.selectedCountries")}: {shippingCountries.join(", ") || translate("shipping.noneSelected")}
            </p>
          </div>
        ) : null}
      </div>
    </fieldset>
  );
}
