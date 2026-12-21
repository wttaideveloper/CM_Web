/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  previewQuery: {
    data: undefined as Blob | undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: readonly unknown[] }) =>
    queryKey[0] === "physician-document-preview"
      ? mocks.previewQuery
      : { data: [], isLoading: false, isError: false },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@ihp/ui", () => ({
  DateCell: () => null,
  ShortId: () => null,
}));

vi.mock("@ihp/physician-onboarding/service", () => ({
  physicianQueryKeys: { documentAccessLog: (id: string) => ["access", id] },
  platformAdminPhysicianService: {},
}));

import { PhysicianDocumentsPanel } from "./PhysicianDocumentsPanel";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const applicantDocument = {
  id: "document-1",
  kind: "license" as const,
  name: "license.pdf",
  content_type: "application/pdf",
  size: 1024,
  uploaded_at: "2026-12-20T00:00:00Z",
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  mocks.previewQuery.data = undefined;
  mocks.previewQuery.isLoading = false;
  mocks.previewQuery.isError = false;
  mocks.previewQuery.refetch.mockReset();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:provider-document"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  container = documentElement();
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root?.unmount());
  vi.restoreAllMocks();
  Reflect.deleteProperty(URL, "createObjectURL");
  Reflect.deleteProperty(URL, "revokeObjectURL");
  container?.remove();
  root = null;
  container = null;
});

describe("PhysicianDocumentsPanel", () => {
  it("renders validated PDF bytes from a blob URL after loading", async () => {
    mocks.previewQuery.data = new Blob(["%PDF-1.7\nvalid test bytes"], {
      type: "application/pdf",
    });
    await act(async () =>
      root?.render(<PhysicianDocumentsPanel documents={[applicantDocument]} />),
    );
    const viewButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "common.view");

    await act(async () => {
      viewButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const iframe = container?.querySelector("iframe");
    expect(iframe?.getAttribute("src")).toBe("blob:provider-document");
  });

  it("shows a retry error and direct same-origin download without opening a blank window", async () => {
    mocks.previewQuery.isError = true;
    const open = vi.spyOn(window, "open");
    await act(async () =>
      root?.render(<PhysicianDocumentsPanel documents={[applicantDocument]} />),
    );
    const viewButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "common.view");

    await act(async () => {
      viewButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(container?.textContent).toContain("review.previewFailed");
    const retryButton = Array.from(
      container?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((button) => button.textContent === "common.retry");
    await act(async () => retryButton?.click());
    expect(mocks.previewQuery.refetch).toHaveBeenCalled();

    const recoveryLinks = Array.from(
      container?.querySelectorAll<HTMLAnchorElement>("a") ?? [],
    );
    expect(
      recoveryLinks.find((link) => link.textContent === "common.download")
        ?.getAttribute("href"),
    ).toBe(
      "/api/platform-super-admin/physicians/documents/document-1/content?download=true",
    );
    expect(
      recoveryLinks.find((link) => link.textContent === "common.download")
        ?.getAttribute("target"),
    ).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });
});

function documentElement() {
  return window.document.createElement("div");
}
