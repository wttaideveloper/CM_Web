/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EnterpriseProfileCompletionReminder } from "./EnterpriseProfileCompletionReminder";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

const copy = {
  title: "Complete your Enterprise profile",
  description: "Add important details.",
  missingLabel: "Missing information",
  fieldLabels: { description: "Business description", phone: "Business phone", category: "Business category", address: "Business address", primaryContactName: "Primary contact name" },
  edit: "Edit Enterprise",
  maybeLater: "Maybe later",
};

async function renderReminder(onEdit = vi.fn(), onDismiss = vi.fn()) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root?.render(<EnterpriseProfileCompletionReminder missingFields={["description", "phone", "category"]} copy={copy} onEdit={onEdit} onDismiss={onDismiss} />));
  return { onEdit, onDismiss };
}

describe("Enterprise profile completion reminder", () => {
  it("lists missing fields, supports edit navigation, and dismisses", async () => {
    const callbacks = await renderReminder();
    expect(container?.textContent).toContain("Business description");
    const buttons = Array.from(container?.querySelectorAll("button") ?? []);
    await act(async () => buttons.find((button) => button.textContent === "Edit Enterprise")?.click());
    await act(async () => buttons.find((button) => button.textContent === "Maybe later")?.click());
    expect(callbacks.onEdit).toHaveBeenCalledTimes(1);
    expect(callbacks.onDismiss).toHaveBeenCalledTimes(1);
  });
});
