// @vitest-environment jsdom

import { afterEach, beforeEach, expect, test } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

import { BookStyleEbookViewer, type EbookPageModel } from "./BookStyleEbookViewer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const pages: EbookPageModel[] = [
  { id: "page-1", title: "Opening", content_html: "<p>First page content</p>" },
  { id: "page-2", title: "Continuation", content_html: "<p>Second page content</p>" },
];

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

function renderViewer(): void {
  act(() => root.render(createElement(BookStyleEbookViewer, { pages, allowProxyRewrite: true })));
}

function pageDocument(): string {
  return container.querySelector("iframe")?.getAttribute("srcdoc") ?? "";
}

function navigationButton(label: string): HTMLButtonElement {
  const button = [...container.querySelectorAll("button")].find((candidate) => candidate.textContent?.trim() === label);
  if (!(button instanceof HTMLButtonElement)) throw new Error(`Missing ${label} button`);
  return button;
}

test("renders the first eBook page and keeps Previous disabled on page one", () => {
  renderViewer();

  expect(pageDocument()).toContain("First page content");
  expect(pageDocument()).not.toContain("Second page content");
  expect(navigationButton("Previous").disabled).toBe(true);
});

test("turning to the next page replaces the rendered page content", () => {
  renderViewer();

  act(() => navigationButton("Next").click());

  expect(pageDocument()).toContain("Second page content");
  expect(pageDocument()).not.toContain("First page content");
  expect(navigationButton("Previous").disabled).toBe(false);
});

test("uses a compact scrollable sheet and supports direct page jumps", () => {
  renderViewer();

  const sheet = container.querySelector("iframe")?.parentElement;
  expect(sheet?.className).toContain("max-w-xl");
  expect(sheet?.className).toContain("h-[min(66vh,460px)]");
  expect(sheet?.className).not.toContain("min-h-[640px]");
  expect(pageDocument()).toContain("padding:24px 28px 52px");
  expect(pageDocument()).toContain("overflow-y:auto");

  const pageJump = container.querySelector("select");
  if (!(pageJump instanceof HTMLSelectElement)) throw new Error("Missing page jump control");
  act(() => {
    pageJump.value = "1";
    pageJump.dispatchEvent(new Event("change", { bubbles: true }));
  });

  expect(pageDocument()).toContain("Second page content");
  expect(pageDocument()).not.toContain("First page content");
  expect(navigationButton("Next").disabled).toBe(true);
});
