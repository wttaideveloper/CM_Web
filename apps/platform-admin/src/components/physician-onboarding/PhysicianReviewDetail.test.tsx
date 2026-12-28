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
  audit: {
    application_id: "application-1",
    items: [],
    total: 0,
    page: 1,
    page_size: 25,
  },
  approveApplication: vi.fn(),
  invalidateQueries: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: {
    mutationFn: (...args: unknown[]) => unknown;
    onError?: (error: unknown) => void;
    onSuccess?: (...args: unknown[]) => void;
  }) => ({
    mutate: (...args: unknown[]) => {
      void Promise.resolve(options.mutationFn(...args))
        .then((result) => options.onSuccess?.(result, ...args))
        .catch((error: unknown) => options.onError?.(error));
    },
    isPending: false,
  }),
  useQuery: ({ queryKey }: { queryKey: readonly unknown[] }) => ({
    data:
      queryKey[0] === "physician-application"
        ? mocks.application
        : queryKey[0] === "physician-application-audit"
          ? mocks.audit
          : mocks.verification,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useQueryClient: () => ({
    setQueryData: vi.fn(),
    invalidateQueries: mocks.invalidateQueries,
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
  ConfirmationDialog: ({
    open,
    onConfirm,
  }: {
    open: boolean;
    onConfirm: () => void;
  }) =>
    open ? (
      <button type="button" onClick={onConfirm}>
        Confirm action
      </button>
    ) : null,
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
    applicationAudit: (
      id: string,
      page: number,
      pageSize: number,
      source?: string,
    ) => ["physician-application-audit", id, { page, pageSize, source }],
  },
  platformAdminPhysicianService: {
    getApplicationById: vi.fn(),
    getApplicationVerification: vi.fn(),
    approveApplication: mocks.approveApplication,
  },
  PhysicianServiceError: class PhysicianServiceError extends Error {
    code: string;

    constructor(
      _status: number,
      payload: { code: string; message: string },
    ) {
      super(payload.message);
      this.code = payload.code;
    }
  },
}));

vi.mock("./PhysicianDocumentsPanel", () => ({
  PhysicianDocumentsPanel: () => null,
}));
vi.mock("./PhysicianVerificationPanel", () => ({
  PhysicianVerificationPanel: () => null,
}));

import { PhysicianReviewDetail } from "./PhysicianReviewDetail";
import { PhysicianServiceError } from "@ihp/physician-onboarding/service";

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
  mocks.approveApplication.mockReset();
  mocks.approveApplication.mockResolvedValue(mocks.application);
  mocks.invalidateQueries.mockReset();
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

  it.each(["approved", "suspended", "rejected", "changes_requested"] as const)(
    "makes verification checkpoints read-only for %s applications",
    async (status) => {
      mocks.application = {
        ...mocks.application!,
        status,
      };

      await act(async () =>
        root?.render(<PhysicianReviewDetail applicationId="application-1" />),
      );

      const checkpointSave = Array.from(
        container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
      ).find((button) => button.textContent === "review.saveCheckpoints");
      const checkboxes = Array.from(
        container?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [],
      );
      const note = container?.querySelector<HTMLInputElement>("#decision-note");

      expect(checkpointSave).toBeUndefined();
      expect(checkboxes.length).toBeGreaterThan(0);
      expect(checkboxes.every((checkbox) => checkbox.disabled)).toBe(true);
      expect(note?.disabled).toBe(true);
    },
  );

  it.each([
    { identity_verified: false, credentials_verified: false },
    { identity_verified: true, credentials_verified: false },
    { identity_verified: false, credentials_verified: true },
  ])(
    "keeps approval disabled until both checkpoints are saved (%o)",
    async (checkpoints) => {
      mocks.application = {
        ...mocks.application!,
        ...checkpoints,
      };

      await act(async () =>
        root?.render(<PhysicianReviewDetail applicationId="application-1" />),
      );

      const approveButton = Array.from(
        container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
      ).find((button) => button.textContent === "review.approve");

      expect(approveButton?.disabled).toBe(true);
      expect(mocks.approveApplication).not.toHaveBeenCalled();
    },
  );

  it("submits approval after both verification checkpoints are saved", async () => {
    mocks.application = {
      ...mocks.application!,
      identity_verified: true,
      credentials_verified: true,
    };

    await act(async () =>
      root?.render(<PhysicianReviewDetail applicationId="application-1" />),
    );

    const approveButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "review.approve");
    expect(approveButton?.disabled).toBe(false);

    await act(async () => approveButton?.click());
    const confirmButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "Confirm action");
    await act(async () => confirmButton?.click());

    expect(mocks.approveApplication).toHaveBeenCalledWith("application-1", "");
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["physician-application", "application-1"],
    });
  });

  it.each([
    "VERIFICATION_REQUIRED",
    "VERIFICATION_FEE_REQUIRED",
    "APPLICATION_NO_LONGER_VALID",
  ])("shows the backend %s approval error inline", async (code) => {
    mocks.application = {
      ...mocks.application!,
      identity_verified: true,
      credentials_verified: true,
    };
    const backendError = new PhysicianServiceError(
      409,
      {
        code,
        message: `Backend rejected approval: ${code}.`,
      },
    );
    mocks.approveApplication.mockRejectedValue(backendError);

    await act(async () =>
      root?.render(<PhysicianReviewDetail applicationId="application-1" />),
    );
    const approveButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "review.approve");
    await act(async () => approveButton?.click());
    const confirmButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "Confirm action");
    await act(async () => confirmButton?.click());

    expect(container?.textContent).toContain(
      `Backend rejected approval: ${code}.`,
    );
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

  it("shows an optional reinstatement note for suspended providers", async () => {
    mocks.application = {
      ...mocks.application!,
      status: "suspended",
    };

    await act(async () =>
      root?.render(<PhysicianReviewDetail applicationId="application-1" />),
    );

    const reason = container?.querySelector<HTMLTextAreaElement>(
      "#decision-reason",
    );
    expect(reason?.placeholder).toBe("review.placeholders.reinstateReason");
    expect(reason?.getAttribute("aria-required")).toBeNull();
    expect(container?.textContent).toContain("review.help.reinstateReason");
  });

  it("offers a separate optional notification message for applicant-facing decisions", async () => {
    await act(async () =>
      root?.render(<PhysicianReviewDetail applicationId="application-1" />),
    );

    const notificationReason = container?.querySelector<HTMLTextAreaElement>(
      "#notification-reason",
    );
    expect(notificationReason?.maxLength).toBe(300);
    expect(container?.textContent).toContain("review.notificationReason");
    expect(container?.textContent).toContain(
      "review.help.notificationReason",
    );
  });
});
