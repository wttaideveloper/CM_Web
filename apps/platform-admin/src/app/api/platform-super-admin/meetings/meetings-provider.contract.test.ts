import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { readPlatformMeetingProviderUpdate, validatePlatformMeetingProviderQuery } from "./_contract";

describe("Super Admin Meeting Provider BFF contract", () => {
  it("allows only empty collection queries", () => {
    expect(validatePlatformMeetingProviderQuery(new URLSearchParams())).toBeNull();
    expect(validatePlatformMeetingProviderQuery(new URLSearchParams("provider=zoom"))).toMatch(/Unsupported/);
  });

  it("accepts exactly enabled and rejects extra or malformed fields", async () => {
    await expect(readPlatformMeetingProviderUpdate(new NextRequest("http://platform.test", { method: "PUT", body: JSON.stringify({ enabled: true }) }))).resolves.toEqual({ enabled: true });
    const extra = await readPlatformMeetingProviderUpdate(new NextRequest("http://platform.test", { method: "PUT", body: JSON.stringify({ enabled: true, provider: "zoom" }) }));
    expect(extra).toMatchObject({ status: 400 });
    const malformed = await readPlatformMeetingProviderUpdate(new NextRequest("http://platform.test", { method: "PUT", body: JSON.stringify({ enabled: "true" }) }));
    expect(malformed).toMatchObject({ status: 400 });
  });
});
