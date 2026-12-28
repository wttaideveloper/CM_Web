// @vitest-environment node

import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getSuperAdminWorkflowJson } = vi.hoisted(() => ({
  getSuperAdminWorkflowJson: vi.fn(),
}));

vi.mock("@/lib/super-admin-server-client", () => ({
  getSuperAdminWorkflowJson,
  superAdminJsonResponse: vi.fn((result: { status: number; body: unknown }) =>
    NextResponse.json(result.body, { status: result.status })),
  superAdminWorkflowErrorResponse: vi.fn((error: unknown) =>
    NextResponse.json({ detail: error instanceof Error ? error.message : "Workflow failure" }, { status: 502 })),
}));

import { PUT } from "./route";

describe("Platform notification read-all proxy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses PUT for /api/v1/users/me/notifications/read-all", async () => {
    getSuperAdminWorkflowJson.mockResolvedValue({
      status: 200,
      body: { marked_read: 3 },
    });

    const response = await PUT();

    expect(response.status).toBe(200);
    expect(getSuperAdminWorkflowJson).toHaveBeenCalledWith(
      "/users/me/notifications/read-all",
      { method: "PUT" },
    );
  });
});
