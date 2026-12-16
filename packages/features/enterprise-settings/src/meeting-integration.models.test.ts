import { describe, expect, it } from "vitest";

import {
  normalizeMeetingAuditResponse,
  normalizeMeetingConnectResponse,
  normalizeMeetingDisconnectResponse,
  normalizeMeetingProvidersResponse,
  normalizeMeetingSettings,
} from "./meeting-integration.models";

const provider = {
  provider: "google_meet",
  label: "Google Meet",
  platform_enabled: true,
  configured: true,
  can_connect: true,
  status: "connected",
  account_email: "owner@example.com",
  account_name: "Owner",
  connected_at: "2026-12-03T07:05:22.191Z",
  is_default: true,
};

describe("Meeting Integration contracts", () => {
  it("normalizes the exact provider enum and connection states", () => {
    const connected = normalizeMeetingProvidersResponse({ items: [provider], default_provider: "google_meet", auto_generate: true });
    expect(connected.items[0]?.status).toBe("connected");
    expect(connected.default_provider).toBe("google_meet");
    expect(normalizeMeetingProvidersResponse({ ...connected, items: [{ ...provider, status: "not_connected", account_email: null, account_name: null, connected_at: null, is_default: false }] }).items[0]?.status).toBe("not_connected");
    expect(normalizeMeetingProvidersResponse({ ...connected, items: [{ ...provider, status: "reconnect_needed" }] }).items[0]?.status).toBe("reconnect_needed");
  });

  it("preserves unavailable providers and nullable settings", () => {
    const response = normalizeMeetingProvidersResponse({ items: [{ ...provider, provider: "zoom", platform_enabled: false, configured: false, can_connect: false, status: "not_connected", account_email: null, account_name: null, connected_at: null, is_default: false }, { ...provider, provider: "teams", is_default: false }], default_provider: null, auto_generate: false });
    expect(response.items[0]?.can_connect).toBe(false);
    expect(normalizeMeetingSettings({ default_provider: null, auto_generate: false })).toEqual({ default_provider: null, auto_generate: false });
  });

  it("normalizes OAuth, disconnect and audit responses", () => {
    expect(normalizeMeetingConnectResponse({ provider: "zoom", authorization_url: "https://zoom.example/oauth", expires_in_seconds: 300 }).provider).toBe("zoom");
    expect(normalizeMeetingDisconnectResponse({ provider: "teams", status: "not_connected" }).status).toBe("not_connected");
    expect(normalizeMeetingAuditResponse({ items: [{ id: "audit-1", action: "connected", provider: null, actor_id: null, resource_type: null, resource_id: null, details: { source: "oauth" }, created_at: "2026-12-03T07:05:22.191Z" }], total: 1 }).items[0]?.details).toEqual({ source: "oauth" });
  });

  it("rejects unknown providers, states, malformed booleans and timestamps", () => {
    expect(() => normalizeMeetingProvidersResponse({ items: [{ ...provider, provider: "google" }], default_provider: null, auto_generate: true })).toThrow();
    expect(() => normalizeMeetingProvidersResponse({ items: [{ ...provider, status: "failed" }], default_provider: null, auto_generate: true })).toThrow();
    expect(() => normalizeMeetingProvidersResponse({ items: [{ ...provider, can_connect: "yes" }], default_provider: null, auto_generate: true })).toThrow();
    expect(() => normalizeMeetingAuditResponse({ items: [], total: 0 })).not.toThrow();
    expect(() => normalizeMeetingAuditResponse({ items: [{ id: "audit-1", action: "connected", provider: null, actor_id: null, resource_type: null, resource_id: null, details: null, created_at: "invalid" }], total: 1 })).toThrow();
  });
});
