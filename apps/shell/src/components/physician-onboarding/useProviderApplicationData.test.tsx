/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applicantPhysicianService,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import { useProviderApplicationData } from "./useProviderApplicationData";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function ApplicationQueryHarness() {
  const { applicationQuery } = useProviderApplicationData();
  return (
    <span data-testid="application-query">
      {applicationQuery.isSuccess && applicationQuery.data === null
        ? "fresh-draft"
        : applicationQuery.isError
          ? "error"
          : "loading"}
    </span>
  );
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let queryClient: QueryClient;

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  vi.spyOn(applicantPhysicianService, "getProfessions").mockResolvedValue([]);
  vi.spyOn(applicantPhysicianService, "getCountries").mockResolvedValue([]);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  queryClient.clear();
  vi.restoreAllMocks();
  container?.remove();
  root = null;
  container = null;
});

describe("useProviderApplicationData", () => {
  it("treats a 404 NO_APPLICATION response as a successful fresh-draft state", async () => {
    const getMyApplication = vi
      .spyOn(applicantPhysicianService, "getMyApplication")
      .mockRejectedValue(
      new PhysicianServiceError(404, {
        code: "NO_APPLICATION",
        message: "No provider application exists.",
      }),
      );

    await act(async () => {
      root?.render(
        <QueryClientProvider client={queryClient}>
          <ApplicationQueryHarness />
        </QueryClientProvider>,
      );
    });

    expect(getMyApplication).toHaveBeenCalledOnce();
    await act(async () => {
      await vi.waitFor(() => {
        expect(
          container?.querySelector('[data-testid="application-query"]')
            ?.textContent,
        ).toBe("fresh-draft");
      });
    });
  });
});
