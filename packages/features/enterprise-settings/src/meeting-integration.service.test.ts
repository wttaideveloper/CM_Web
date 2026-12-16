import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildMeetingAuditUrl,
  connectMeetingProvider,
  disconnectMeetingProvider,
  getMeetingAudit,
  isSafeMeetingAuthorizationUrl,
  meetingIntegrationErrorMessage,
  updateMeetingSettings,
} from "./meeting-integration.service";

const settings = { default_provider: null, auto_generate: true };

describe("Meeting Integration service", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("uses the verified paths, provider IDs and audit limit", () => {
    expect(buildMeetingAuditUrl()).toBe("/api/v1/meetings/audit?limit=50");
    expect(buildMeetingAuditUrl(200, "11111111-1111-4111-8111-111111111111")).toContain("limit=200&tenant_id=11111111-1111-4111-8111-111111111111");
    expect(() => buildMeetingAuditUrl(0)).toThrow();
    expect(() => buildMeetingAuditUrl(201)).toThrow();
  });

  it("sends only changed settings and preserves OAuth/disconnect methods", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(settings), { status: 200 }));
    await updateMeetingSettings({ default_provider: "zoom" });
    expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/meetings/settings", expect.objectContaining({ method: "PUT", credentials: "include", body: JSON.stringify({ default_provider: "zoom" }) }));

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ provider: "google_meet", authorization_url: "https://accounts.google.com/oauth", expires_in_seconds: 300 }), { status: 200 }));
    await connectMeetingProvider("google_meet");
    expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/meetings/providers/google_meet/connect", expect.objectContaining({ method: "POST" }));

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ provider: "google_meet", status: "not_connected" }), { status: 200 }));
    await disconnectMeetingProvider("google_meet");
    expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/meetings/providers/google_meet", expect.objectContaining({ method: "DELETE" }));
  });

  it("validates authorization destinations and handles audit reads/errors", async () => {
    expect(isSafeMeetingAuthorizationUrl("https://zoom.example/oauth")).toBe(true);
    expect(isSafeMeetingAuthorizationUrl("http://zoom.example/oauth")).toBe(false);
    expect(isSafeMeetingAuthorizationUrl("https://user:password@zoom.example/oauth")).toBe(false);

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ items: [], total: 0 }), { status: 200 }));
    await getMeetingAudit(25);
    expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/meetings/audit?limit=25", expect.objectContaining({ method: "GET", credentials: "include" }));

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ detail: "Forbidden" }), { status: 403 }));
    await expect(getMeetingAudit()).rejects.toMatchObject({ status: 403 });
    expect(meetingIntegrationErrorMessage(new Error("network"))).toBe("network");
  });
});
