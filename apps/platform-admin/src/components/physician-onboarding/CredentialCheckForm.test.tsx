/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CredentialCheckForm } from "./CredentialCheckForm";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  invalidateQueries: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({
    mutate: mocks.mutate,
    isPending: false,
  }),
  useQueryClient: () => ({
    invalidateQueries: mocks.invalidateQueries,
  }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.mutate.mockReset();
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("CredentialCheckForm", () => {
  it("shows provider not configured and hides manual recording", async () => {
    await act(async () => {
      root?.render(
        <CredentialCheckForm
          applicationId="application-1"
          provider="none"
          hasConsent
          latest={null}
        />,
      );
    });

    expect(container?.textContent).toContain("verification.providerNotConfigured");
    expect(container?.querySelector("#cred-status")).toBeNull();
  });

  it("requires consent before manual recording", async () => {
    await act(async () => {
      root?.render(
        <CredentialCheckForm
          applicationId="application-1"
          provider="manual"
          hasConsent={false}
          latest={null}
        />,
      );
    });

    expect(container?.textContent).toContain("verification.consentMissingHint");
    expect(container?.querySelector("#cred-status")).toBeNull();
  });

  it("shows manual outcome fields and the saved reviewer note", async () => {
    await act(async () => {
      root?.render(
        <CredentialCheckForm
          applicationId="application-1"
          provider="manual"
          hasConsent
          latest={{
            id: "check-1",
            kind: "credential",
            status: "verified",
            provider: "WES",
            reference_id: "WES-2026-00417",
            confidence: null,
            result: {
              advisory: true,
              note: "Degree confirmed by the issuing university",
            },
            error: null,
            requested_by: "admin-1",
            created_at: "2026-12-21T00:00:00Z",
            completed_at: "2026-12-21T00:00:05Z",
          }}
        />,
      );
    });

    expect(container?.textContent).toContain("WES");
    expect(container?.textContent).toContain("WES-2026-00417");
    expect(container?.textContent).toContain(
      "Degree confirmed by the issuing university",
    );
    expect(container?.querySelector("#cred-status")).not.toBeNull();
  });
});
