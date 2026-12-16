// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReasonDialogModal } from "./ReasonDialogModal";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function setValue(element: HTMLTextAreaElement, value: string): void {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function textarea(): HTMLTextAreaElement {
  const element = container.querySelector("textarea");
  if (!(element instanceof HTMLTextAreaElement)) throw new Error("Missing reason textarea");
  return element;
}

function submitButton(): HTMLButtonElement {
  const button = container.querySelector('button[type="submit"]');
  if (!(button instanceof HTMLButtonElement)) throw new Error("Missing submit button");
  return button;
}

function render(options: { busy?: boolean } = {}) {
  const onClose = vi.fn();
  const onSubmit = vi.fn();
  act(() => {
    root.render(createElement(ReasonDialogModal, {
      title: "Reject Cancellation — ORD-1001",
      description: "Explain why the request cannot be approved.",
      placeholder: "e.g. The parcel has already been dispatched.",
      confirmLabel: "Reject Cancellation",
      busy: options.busy ?? false,
      onClose,
      onSubmit,
    }));
  });
  return { onClose, onSubmit };
}

describe("ReasonDialogModal", () => {
  it("renders the decision copy and caps the reason at 500 characters", () => {
    render();
    expect(container.textContent).toContain("Reject Cancellation — ORD-1001");
    expect(container.textContent).toContain("3–500 characters.");
    expect(textarea().getAttribute("maxLength")).toBe("500");
    expect(submitButton().disabled).toBe(true);
  });

  it("requires at least three non-whitespace characters", () => {
    render();
    act(() => setValue(textarea(), "  a  "));
    expect(textarea().getAttribute("aria-invalid")).toBe("true");
    expect(container.textContent).toContain("Enter at least 3 characters.");
    expect(submitButton().disabled).toBe(true);

    act(() => setValue(textarea(), "  abc  "));
    expect(textarea().getAttribute("aria-invalid")).toBe("false");
    expect(submitButton().disabled).toBe(false);
  });

  it("submits the trimmed reason exactly once", () => {
    const { onSubmit } = render();
    act(() => setValue(textarea(), "  Item already shipped.  "));
    act(() => submitButton().click());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith("Item already shipped.");
  });

  it("does not submit while busy and supports going back", () => {
    const { onClose, onSubmit } = render({ busy: true });
    act(() => setValue(textarea(), "Item already shipped."));
    expect(submitButton().textContent).toContain("Saving...");
    expect(submitButton().disabled).toBe(true);

    const back = Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Go Back");
    act(() => back?.click());
    expect(onClose).toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
