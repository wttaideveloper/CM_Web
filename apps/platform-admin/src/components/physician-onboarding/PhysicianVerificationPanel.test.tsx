/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PhysicianVerificationPanel } from "./PhysicianVerificationPanel";

const mocks = vi.hoisted(() => ({
  summary: {
    application_id: "application-1",
    advisory: true,
    ai_enabled: false,
    credential_provider: "none",
    document_ai: null,
    credential: null,
    online: null,
    consents: [
      {
        purpose: "online_verification",
        granted: true,
        granted_at: "2026-12-17T00:00:00Z",
        revoked_at: null,
        notice_version: "1",
      },
    ],
    fee: null,
    history: [],
  },
  invalidateQueries: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQuery: () => ({
    data: mocks.summary,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("./CredentialCheckForm", () => ({
  CredentialCheckForm: () => null,
}));
vi.mock("./VerificationFeeReviewPanel", () => ({
  VerificationFeeReviewPanel: () => null,
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("PhysicianVerificationPanel", () => {
  it("disables AI but keeps a consented online check independent of AI settings", async () => {
    mocks.summary.ai_enabled = false;
    mocks.summary.document_ai = null;

    await act(async () => {
      root?.render(<PhysicianVerificationPanel applicationId="application-1" />);
    });

    const buttons = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    );
    const onlineCheckButton = buttons.find((button) =>
      button.textContent?.includes("verification.runOnlineCheck"),
    );
    const aiCheckButton = buttons.find((button) =>
      button.textContent?.includes("verification.runAiCheck"),
    );

    expect(onlineCheckButton?.disabled).toBe(false);
    expect(aiCheckButton).toBeUndefined();
    expect(container?.textContent).toContain(
      "verification.disabledEnvironment",
    );
  });

  it("enables consented checks and renders structured findings without raw JSON", async () => {
    mocks.summary.ai_enabled = true;
    mocks.summary.consents = [
      {
        purpose: "online_verification",
        granted: true,
        granted_at: "2026-12-17T00:00:00Z",
        revoked_at: null,
        notice_version: "1",
      },
    ];
    mocks.summary.online = {
      id: "online-check-1",
      kind: "online",
      status: "completed",
      provider: "gemini",
      reference_id: null,
      confidence: 0.72,
      result: {
        summary: "Public sources support the applicant profile.",
        findings: ["Name matches a public professional profile."],
        sources: [
          { title: "Professional Registry", url: "https://registry.example.test/profile" },
        ],
        risk_flags: ["low_signal"],
      },
      error: null,
      requested_by: "admin-1",
      created_at: "2026-12-17T00:00:00Z",
      completed_at: "2026-12-17T00:00:05Z",
    } as never;
    mocks.summary.document_ai = {
      id: "check-1",
      kind: "document_ai",
      status: "completed",
      provider: "gemini",
      reference_id: null,
      confidence: 0.92,
      result: {
        summary: "Registration number matches uploaded license.",
        risk_flags: [],
        cited_sources: [
          { title: "Medical Registry", url: "https://registry.example.test/123" },
        ],
      },
      error: null,
      requested_by: "admin-1",
      created_at: "2026-12-17T00:00:00Z",
      completed_at: "2026-12-17T00:00:05Z",
    } as never;

    await act(async () => {
      root?.render(<PhysicianVerificationPanel applicationId="application-1" />);
    });

    const buttons = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    );
    const onlineCheckButton = buttons.find((button) =>
      button.textContent?.includes("verification.runOnlineCheck"),
    );
    const aiCheckButton = buttons.find((button) =>
      button.textContent?.includes("verification.runAiCheck"),
    );

    expect(onlineCheckButton?.disabled).toBe(false);
    expect(aiCheckButton).toBeUndefined();
    expect(container?.textContent).toContain("verification.consentMissing");
    expect(container?.textContent).toContain(
      "Registration number matches uploaded license.",
    );
    expect(container?.textContent).toContain("Medical Registry");
    expect(container?.textContent).toContain(
      "Public sources support the applicant profile.",
    );
    expect(container?.textContent).toContain("Professional Registry");
    expect(container?.textContent).toContain("verification.completedAt");
    expect(container?.textContent).toContain(
      "verification.sourceTimestampHint",
    );
    expect(container?.querySelector("pre")).toBeNull();
  });
});
