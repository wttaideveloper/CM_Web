import { afterEach, expect, test, vi } from "vitest";

import { reviewEbook } from "./ebook-approval.service";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("posts eBook decisions to the three-segment BFF review path", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
  vi.stubGlobal("fetch", fetchMock);

  await reviewEbook("t-123", "section-1", "lesson-1", {
    action: "approve",
    publish: false,
    note: "Approved. Author can publish when ready.",
  });

  expect(fetchMock).toHaveBeenCalledWith(
    "/api/platform-super-admin/ebook-approvals/t-123/section-1/lesson-1",
    expect.objectContaining({ method: "POST", credentials: "include" }),
  );
  const init = fetchMock.mock.calls[0][1] as RequestInit;
  expect(JSON.parse(String(init.body))).toEqual({
    action: "approve",
    publish: false,
    note: "Approved. Author can publish when ready.",
  });
});
