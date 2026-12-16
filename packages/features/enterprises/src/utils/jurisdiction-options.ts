import { Country, State } from "country-state-city";

/** Search option shape shared by enterprise country and state selectors. */
export interface JurisdictionSelectOption {
  value: string;
  label: string;
  keywords: readonly string[];
}

const COUNTRY_OPTIONS: readonly JurisdictionSelectOption[] = Country.getAllCountries()
  .map(({ name, isoCode }) => ({
    value: isoCode,
    label: `${name} (${isoCode})`,
    keywords: [name, isoCode],
  }))
  .sort((left, right) => left.label.localeCompare(right.label));

/** Returns sorted ISO 3166-1 alpha-2 countries with searchable names and codes. */
export function getCountryJurisdictionOptions(): readonly JurisdictionSelectOption[] {
  return COUNTRY_OPTIONS;
}

/** Returns the known state or province names and abbreviations for a country code. */
export function getStateRegionOptions(countryCode: string): readonly JurisdictionSelectOption[] {
  return State.getStatesOfCountry(countryCode.trim().toUpperCase())
    .map(({ name, isoCode }) => ({
      value: name,
      label: name,
      keywords: [name, isoCode],
    }))
    .sort((left, right) => left.label.localeCompare(right.label));
}
