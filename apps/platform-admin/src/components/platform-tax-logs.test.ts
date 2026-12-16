import { describe, expect, it } from "vitest";

import platformI18n, { platformI18nReady } from "../i18n/platform-i18n";
import { toInclusiveTaxLogDate } from "./platform-tax-logs";

describe("tax activity date filters", () => {
  it("includes the full selected end date", () => {
    expect(toInclusiveTaxLogDate("2026-12-10")).toBe("2026-12-10T23:59:59.999999");
  });

  it("leaves an unset end date unfiltered", () => {
    expect(toInclusiveTaxLogDate(undefined)).toBeUndefined();
  });
});

describe("tax activity translations", () => {
  it("resolves the section description and date hints from the active namespace", async () => {
    await platformI18nReady;

    expect(platformI18n.t("taxLogs.description", { ns: "platformTaxRules" })).toContain("Review stopped checkouts");
    expect(platformI18n.t("taxLogs.fromPlaceholder", { ns: "platformTaxRules" })).toBe("Optional start date");
    expect(platformI18n.t("taxLogs.toPlaceholder", { ns: "platformTaxRules" })).toBe("Optional end date");
  });

  it("resolves current registration and mapping guidance from the active namespace", async () => {
    await platformI18nReady;

    expect(platformI18n.t("taxConfig.registrationTracker.title", { ns: "platformTaxRules" })).toBe("Tax registration tracker");
    expect(platformI18n.t("taxConfig.registrationTracker.description", { ns: "platformTaxRules" })).toContain("don't affect Stripe Tax");
    expect(platformI18n.t("taxConfig.registrationTracker.noRecords", { ns: "platformTaxRules" })).toBe("No registration records added.");
    expect(platformI18n.t("taxConfig.registrationTracker.notice", { ns: "platformTaxRules" })).toContain("does not activate Stripe Tax registrations");
    expect(platformI18n.t("taxMapping.defaultMapping", { ns: "platformTaxRules" })).toBe("Built-in mapping");
    expect(platformI18n.t("taxMapping.defaultMappingNote", { ns: "platformTaxRules" })).toContain("confirm it before live tax use");
    expect(platformI18n.t("taxMapping.financeReviewNeeded", { ns: "platformTaxRules" })).toBe("Finance confirmation needed");
    expect(platformI18n.t("taxMapping.financeReviewNote", { ns: "platformTaxRules" })).toContain("Finance has not confirmed this category yet");
  });
});
