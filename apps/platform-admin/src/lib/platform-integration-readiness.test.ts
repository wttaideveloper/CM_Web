import { describe, expect, it } from "vitest";

import {
  INTEGRATION_READINESS_KEYS,
  normalizePlatformIntegrationReadiness,
} from "./platform-integration-readiness";

const item = (key: (typeof INTEGRATION_READINESS_KEYS)[number]) => ({
  key,
  label: key,
  feature: key.includes("calendar") ? "calendar" : "meeting",
  provider: key,
  configured: true,
  credential_source: "own",
  platform_enabled: key.includes("calendar") ? null : true,
  can_connect: true,
  missing_settings: [],
  redirect_uri: "https://platform.test/api/v1/integrations/callback",
  redirect_base_source: "environment",
  scopes: ["calendar.read"],
  connections: 2,
  warnings: [],
});

describe("Platform Integration Readiness contract", () => {
  it("normalizes all five providers and shared readiness without retaining secrets", () => {
    const readiness = normalizePlatformIntegrationReadiness({
      items: INTEGRATION_READINESS_KEYS.map(item),
      shared: {
        token_encryption_key: "dedicated",
        frontend_url: "https://platform.test",
        frontend_url_is_local: false,
        invitation_sender: "noreply@platform.test",
        smtp_configured: true,
        smtp_host: "smtp.test",
        missing_tables: [],
        warnings: [],
        secret: "must not be surfaced",
      },
      note: "Configured does not prove live connectivity.",
      access_token: "must not be surfaced",
    });

    expect(readiness.items.map((entry) => entry.key)).toEqual(INTEGRATION_READINESS_KEYS);
    expect(readiness.shared.smtp_host).toBe("smtp.test");
    expect(readiness).not.toHaveProperty("access_token");
    expect(readiness.shared).not.toHaveProperty("secret");
  });

  it("defaults optional warning and count arrays while preserving nullable calendar enablement", () => {
    const readiness = normalizePlatformIntegrationReadiness({
      items: [{ ...item("google_calendar"), connections: undefined, warnings: undefined, platform_enabled: null }],
      shared: { token_encryption_key: "derived_from_SECRET_KEY", frontend_url: "https://platform.test", frontend_url_is_local: false, invitation_sender: null, smtp_configured: false, smtp_host: "unset" },
      note: "Report",
    });

    expect(readiness.items[0]).toMatchObject({ connections: 0, warnings: [], platform_enabled: null });
    expect(readiness.shared.missing_tables).toEqual([]);
  });

  it("rejects unsupported provider keys and malformed required fields", () => {
    expect(() => normalizePlatformIntegrationReadiness({ items: [{ ...item("zoom"), key: "skype" }], shared: {}, note: "Report" })).toThrow(/key/);
    expect(() => normalizePlatformIntegrationReadiness({ items: [item("zoom")], shared: { token_encryption_key: "dedicated" }, note: "Report" })).toThrow(/frontend_url/);
  });
});
