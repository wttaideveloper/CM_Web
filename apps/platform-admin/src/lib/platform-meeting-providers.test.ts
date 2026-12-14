import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@ihp/auth", () => ({ authenticatedFetch: vi.fn() }));

import { authenticatedFetch } from "@ihp/auth";
import {
  buildPlatformMeetingProviderUrl,
  buildPlatformMeetingProvidersUrl,
  getPlatformMeetingProviders,
  normalizePlatformMeetingProviderList,
  updatePlatformMeetingProvider,
} from "./platform-meeting-providers";

const provider = { provider: "google_meet", label: "Google Meet", enabled: true, configured: true, connected_businesses: 4 } as const;

describe("Platform Meeting Provider contract", () => {
  beforeEach(() => vi.mocked(authenticatedFetch).mockReset());
  afterEach(() => vi.clearAllMocks());

  it("normalizes enabled, configured and connected-business state", () => {
    expect(normalizePlatformMeetingProviderList({ items: [provider, { provider: "zoom", label: "Zoom", enabled: false, configured: false, connected_businesses: 0 }] })).toEqual({ items: [provider, { provider: "zoom", label: "Zoom", enabled: false, configured: false, connected_businesses: 0 }] });
    expect(normalizePlatformMeetingProviderList({ items: [] })).toEqual({ items: [] });
  });

  it("rejects unsupported providers, duplicate records and malformed counts", () => {
    expect(() => normalizePlatformMeetingProviderList({ items: [{ ...provider, provider: "unsupported" }] })).toThrow(/malformed/);
    expect(() => normalizePlatformMeetingProviderList({ items: [provider, provider] })).toThrow(/malformed/);
    expect(() => normalizePlatformMeetingProviderList({ items: [{ ...provider, connected_businesses: -1 }] })).toThrow(/connected_businesses/);
    expect(() => buildPlatformMeetingProviderUrl("unsupported" as never)).toThrow(/not supported/);
  });

  it("uses the documented collection GET and exact PUT payload", async () => {
    vi.mocked(authenticatedFetch).mockResolvedValueOnce(new Response(JSON.stringify({ items: [provider] }), { status: 200 }));
    await expect(getPlatformMeetingProviders()).resolves.toEqual({ items: [provider] });
    expect(authenticatedFetch).toHaveBeenCalledWith(buildPlatformMeetingProvidersUrl(), expect.objectContaining({ method: "GET", credentials: "include" }));

    vi.mocked(authenticatedFetch).mockResolvedValueOnce(new Response(JSON.stringify({ ...provider, enabled: false }), { status: 200 }));
    await expect(updatePlatformMeetingProvider("google_meet", false)).resolves.toEqual({ ...provider, enabled: false });
    expect(authenticatedFetch).toHaveBeenLastCalledWith(buildPlatformMeetingProviderUrl("google_meet"), expect.objectContaining({ method: "PUT", body: JSON.stringify({ enabled: false }) }));
  });

  it("maps unauthorized and malformed responses without claiming success", async () => {
    vi.mocked(authenticatedFetch).mockResolvedValueOnce(new Response(JSON.stringify({ detail: "Forbidden" }), { status: 403 }));
    await expect(getPlatformMeetingProviders()).rejects.toMatchObject({ status: 403 });
    vi.mocked(authenticatedFetch).mockResolvedValueOnce(new Response(JSON.stringify({ items: [{ ...provider, enabled: "yes" }] }), { status: 200 }));
    await expect(getPlatformMeetingProviders()).rejects.toMatchObject({ status: 502 });
  });
});
