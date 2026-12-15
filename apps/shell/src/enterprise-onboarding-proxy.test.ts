import { afterEach, describe, expect, it, vi } from "vitest";

import shellConfig from "../next.config";
import enterpriseAdminConfig from "../../enterprise-admin/next.config";

afterEach(() => vi.unstubAllEnvs());

async function fallbackRoutes(config: typeof shellConfig) {
  vi.stubEnv("AUTH_API_BASE_URL", "https://auth.test.invalid");
  vi.stubEnv("CHAT_API_BASE_URL", "https://chat.test.invalid");
  const rewrites = await config.rewrites?.();
  if (!rewrites || Array.isArray(rewrites)) throw new Error("Expected fallback rewrite configuration.");
  return rewrites.fallback;
}

describe("Enterprise onboarding proxy coverage", () => {
  it("forwards both self-service paths through the Shell Marketplace proxy", async () => {
    const routes = await fallbackRoutes(shellConfig);
    expect(routes).toEqual(expect.arrayContaining([
      { source: "/api/v1/enterprises", destination: "https://chat.test.invalid/api/v1/enterprises/" },
      { source: "/api/v1/enterprises/:path*", destination: "https://chat.test.invalid/api/v1/enterprises/:path*" },
    ]));
  });

  it("retains the existing Enterprise Admin nested Enterprise proxy", async () => {
    const routes = await fallbackRoutes(enterpriseAdminConfig);
    expect(routes).toEqual(expect.arrayContaining([
      { source: "/api/v1/enterprises/:path*", destination: "https://chat.test.invalid/api/v1/enterprises/:path*" },
    ]));
  });
});
