import assert from "node:assert/strict";
import test from "node:test";

import { getCountryJurisdictionOptions, getStateRegionOptions } from "./jurisdiction-options.ts";

test("provides searchable country names with ISO alpha-2 values", () => {
  const countries = getCountryJurisdictionOptions();
  assert.deepEqual(countries.find(({ value }) => value === "IN"), {
    value: "IN",
    label: "India (IN)",
    keywords: ["India", "IN"],
  });
  assert.deepEqual(countries.find(({ value }) => value === "US"), {
    value: "US",
    label: "United States (US)",
    keywords: ["United States", "US"],
  });
});

test("provides known state and province names for supported countries", () => {
  const india = getStateRegionOptions("in");
  const unitedStates = getStateRegionOptions("US");
  const canada = getStateRegionOptions("CA");

  assert.ok(india.some(({ value }) => value === "Karnataka"));
  assert.ok(india.some(({ value }) => value === "Tamil Nadu"));
  assert.ok(unitedStates.some(({ value }) => value === "California"));
  assert.ok(canada.some(({ value }) => value === "Ontario"));
  assert.deepEqual(getStateRegionOptions("ZZ"), []);
});
