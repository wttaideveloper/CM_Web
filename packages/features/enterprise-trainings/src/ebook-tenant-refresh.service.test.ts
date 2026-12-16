import { beforeEach, describe, expect, it, vi } from "vitest";

const { authenticatedFetchMock, refreshSessionMock } = vi.hoisted(() => ({
  authenticatedFetchMock: vi.fn(),
  refreshSessionMock: vi.fn(),
}));

vi.mock("@ihp/auth", () => ({
  authenticatedFetch: authenticatedFetchMock,
  refreshAuthSessionSingleFlight: refreshSessionMock,
}));

import { submitTrainingEbookForApproval } from "./trainings.service";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("eBook authoring tenant-session recovery", () => {
  beforeEach(() => {
    authenticatedFetchMock.mockReset();
    refreshSessionMock.mockReset();
    refreshSessionMock.mockResolvedValue({} as never);
  });

  it("refreshes and replays a rejected submit once when the session tenant claim is stale", async () => {
    authenticatedFetchMock
      .mockResolvedValueOnce(jsonResponse({ detail: "Not authorized for this tenant" }, 403))
      .mockResolvedValueOnce(jsonResponse({ data: { status: "pending_approval" } }));

    await submitTrainingEbookForApproval("training-1", "section-1", "lesson-1", 4);

    expect(refreshSessionMock).toHaveBeenCalledTimes(1);
    expect(authenticatedFetchMock).toHaveBeenCalledTimes(2);
    expect(authenticatedFetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "POST" });
    expect(authenticatedFetchMock.mock.calls[1]?.[1]).toMatchObject({ method: "POST" });
  });

  it("does not replay a 403 for a different authorization reason", async () => {
    authenticatedFetchMock.mockResolvedValueOnce(jsonResponse({ detail: "Not authorized" }, 403));

    await expect(submitTrainingEbookForApproval("training-1", "section-1", "lesson-1", 4)).rejects.toThrow("Not authorized");

    expect(refreshSessionMock).not.toHaveBeenCalled();
    expect(authenticatedFetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns an actionable message after a tenant mismatch survives refresh", async () => {
    authenticatedFetchMock.mockResolvedValue(jsonResponse({ detail: "Not authorized for this tenant" }, 403));

    await expect(submitTrainingEbookForApproval("training-1", "section-1", "lesson-1", 4)).rejects.toThrow(/correct organization/);

    expect(refreshSessionMock).toHaveBeenCalledTimes(1);
    expect(authenticatedFetchMock).toHaveBeenCalledTimes(2);
  });
});
