import { describe, expect, it } from "vitest";

import { buildEnterpriseSettingsTabPath, getEnterpriseSettingsTab } from "./enterprise-settings-tabs";

describe("Enterprise Settings tabs", () => {
  it("defaults unknown or missing tabs to General", () => {
    expect(getEnterpriseSettingsTab(null)).toBe("general");
    expect(getEnterpriseSettingsTab("unsupported")).toBe("general");
    expect(getEnterpriseSettingsTab("calendar")).toBe("calendar");
    expect(getEnterpriseSettingsTab("meetings")).toBe("meetings");
    expect(getEnterpriseSettingsTab("tax-currency")).toBe("general");
    expect(getEnterpriseSettingsTab("tax-currency", true)).toBe("tax-currency");
  });

  it("preserves unrelated query parameters while selecting a tab", () => {
    expect(buildEnterpriseSettingsTabPath("/admin/settings", "notice=1", "calendar")).toBe("/admin/settings?notice=1&tab=calendar");
    expect(buildEnterpriseSettingsTabPath("/admin/settings", "tab=meetings&notice=1", "general")).toBe("/admin/settings?notice=1");
    expect(buildEnterpriseSettingsTabPath("/admin/settings", "notice=1", "tax-currency")).toBe("/admin/settings?notice=1&tab=tax-currency");
  });
});
