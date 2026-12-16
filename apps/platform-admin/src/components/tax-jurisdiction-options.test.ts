import assert from "node:assert/strict";
import test from "node:test";

import {
  formatCountryOption,
  formatStateOption,
  getCountryOptions,
  getStateOptionsForCountry,
} from "./tax-jurisdiction-options.ts";

test("country options include searchable ISO-2 codes and are alphabetized", () => {
  const countries = getCountryOptions();
  const india = countries.find((country) => country.code === "IN");
  assert.ok(countries.length > 240);
  assert.ok(india);
  assert.equal(formatCountryOption(india), "India (IN)");
  assert.ok(countries.every((country, index) => {
    const previousCountry = countries[index - 1];
    return !previousCountry || previousCountry.name.localeCompare(country.name) <= 0;
  }));
});

test("state options are selected by country and formatted with region codes", () => {
  const indiaStates = getStateOptionsForCountry("in");
  const karnataka = indiaStates.find((state) => state.code === "KA");
  assert.ok(karnataka);
  assert.equal(formatStateOption(karnataka), "Karnataka (KA)");
  assert.ok(getStateOptionsForCountry("US").some((state) => state.code === "CA"));
  assert.deepEqual(getStateOptionsForCountry("ZZ"), []);
});
