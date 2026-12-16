import assert from "node:assert/strict";
import test from "node:test";

type Rewrite = { source: string; destination: string };

async function getRewrites(configPath: string): Promise<Rewrite[]> {
  const configModule = await import(new URL(configPath, import.meta.url).href) as {
    default: { rewrites: () => Promise<{ fallback: Rewrite[] }> };
  };
  return (await configModule.default.rewrites()).fallback;
}

function restoreEnvironment(previous: Readonly<Record<string, string | undefined>>): void {
  for (const [name, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}

async function assertCalendarRewrite(configPath: string): Promise<void> {
  const names = ["AUTH_API_BASE_URL", "CHAT_API_BASE_URL"] as const;
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  process.env.AUTH_API_BASE_URL = "https://auth.example.test/api/v1";
  process.env.CHAT_API_BASE_URL = "https://marketplace.example.test/api/v1";
  try {
    const rewrites = await getRewrites(configPath);
    assert.deepEqual(
      rewrites.find((rewrite) => rewrite.source === "/api/v1/calendar"),
      { source: "/api/v1/calendar", destination: "https://marketplace.example.test/api/v1/calendar" },
    );
  } finally {
    restoreEnvironment(previous);
  }
}

test("Enterprise Admin forwards the Unified Calendar path through the configured marketplace API", async () => {
  await assertCalendarRewrite("../../../../apps/enterprise-admin/next.config.ts");
});

test("Shell forwards the Unified Calendar path through the configured marketplace API", async () => {
  await assertCalendarRewrite("../../../../apps/shell/next.config.ts");
});
