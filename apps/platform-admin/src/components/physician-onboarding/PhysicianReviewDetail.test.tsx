/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ApplicationVerificationSummary,
  PhysicianApplication,
} from "@ihp/physician-onboarding/types";

const mocks = vi.hoisted(() => ({
  application: null as PhysicianApplication | null,
  verification: null as ApplicationVerificationSummary | null,
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQuery: ({ queryKey }: { queryKey: readonly unknown[] }) => ({
    data:
      queryKey[0] === "physician-application"
        ? mocks.application
        : mocks.verification,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useQueryClient: () => ({
    setQueryData: vi.fn(),
    invalidateQueries: vi.fn(),
  }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) =>
      values ? `${key} ${JSON.stringify(values)}` : key,
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock("@ihp/ui", () => ({
  ConfirmationDialog: () => null,
  DateCell: () => null,
  ShortId: () => <span>application-id</span>,
  StatusPill: ({ label }: { label: string }) => <span>{label}</span>,
}));

vi.mock("@ihp/physician-onboarding/service", () => ({
  physicianQueryKeys: {
    applicationDetail: (id: string) => ["physician-application", id],
    applicationVerification: (id: string) => [
      "physician-application-verification",
      id,
    ],
  },
  platformAdminPhysicianService: {
    getApplicationById: vi.fn(),
    getApplicationVerification: vi.fn(),
  },
  PhysicianServiceError: class PhysicianServiceError extends Error {},
}));

vi.mock("./PhysicianDocumentsPanel", () => ({
  PhysicianDocumentsPanel: () => null,
}));
vi.mock("./PhysicianVerificationPanel", () => ({
  PhysicianVerificationPanel: () => null,
}));

import { PhysicianReviewDetail } from "./PhysicianReviewDetail";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mocks.application = {
    id: "application-1",
    status: "submitted",
    can_edit: false,
    can_submit: false,
    missing: [],
    full_name: "Alex Provider",
    profession: "physician",
    country: "IN",
    specialty: "Cardiology",
    qualification: "MBBS",
    personal_id_number_masked: "XXXXX1234X",
    identity_verified: false,
    credentials_verified: false,
    documents: [],
    history: [],
    created_at: "2026-12-20T00:00:00Z",
    updated_at: "2026-12-20T00:00:00Z",
  };
  mocks.verification = {
    application_id: "application-1",
    advisory: true,
    ai_enabled: false,
    credential_provider: "none",
    document_ai: null,
    credential: null,
    online: null,
    consents: [],
    fee: null,
    history: [],
  };
  container = window.document.createElement("div");
  window.document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("PhysicianReviewDetail", () => {
  it("explains checkpoint blockers, keeps the submitted status, and compares applicant details", async () => {
    await act(async () =>
      root?.render(<PhysicianReviewDetail applicationId="application-1" />),
    );

    const approveButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "review.approve");

    expect(approveButton?.disabled).toBe(true);
    expect(container?.textContent).toContain("review.notSaved");
    expect(container?.textContent).toContain("review.reasonRequiredForDecisions");
    expect(container?.textContent).toContain("Cardiology");
    expect(container?.textContent).toContain("MBBS");
    expect(container?.textContent).toContain("XXXXX1234X");
    expect(container?.textContent).toContain("status.submitted");
  });

  it("keeps approval disabled when an approval-required fee is not cleared", async () => {
    mocks.application = {
      ...mocks.application!,
      identity_verified: true,
      credentials_verified: true,
    };
    mocks.verification = {
      ...mocks.verification!,
      fee: {
        enabled: true,
        required: true,
        collect_before: "approval",
        state: "unpaid",
      } as ApplicationVerificationSummary["fee"],
    };

    await act(async () =>
      root?.render(<PhysicianReviewDetail applicationId="application-1" />),
    );

    const approveButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "review.approve");

    expect(approveButton?.disabled).toBe(true);
    expect(container?.textContent).toContain("review.notCleared");
  });

  it("shows retry and manual-link actions for approved providers without portal setup", async () => {
    mocks.application = {
      ...mocks.application!,
      status: "approved",
      portal_access: "not_set_up",
    };

    await act(async () =>
      root?.render(<PhysicianReviewDetail applicationId="application-1" />),
    );

    expect(container?.textContent).toContain("portalAccess.states.not_set_up");
    expect(container?.textContent).toContain("portalAccess.retry");
    expect(container?.textContent).toContain("portalAccess.link");
  });
});
