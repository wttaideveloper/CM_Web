/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { EnterpriseServiceBanner } from "./EnterpriseServiceBanner";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) {
    act(() => root?.unmount());
  }
  container?.remove();
  root = null;
  container = null;
});

async function renderBanner(url: string | null) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  await act(async () => {
    root?.render(<EnterpriseServiceBanner url={url} serviceName="Yoga class" />);
  });
}

describe("My Enterprise Service banner rendering", () => {
  it("renders the mapped banner URL", async () => {
    await renderBanner("/api/v1/uploads/services/banner.jpg");

    expect(container?.querySelector("img")?.getAttribute("src")).toBe(
      "/api/v1/uploads/services/banner.jpg",
    );
  });

  it("uses initials when the banner is absent or fails", async () => {
    await renderBanner(null);
    expect(container?.querySelector("img")).toBeNull();
    expect(container?.textContent).toBe("YC");

    await renderBanner("/api/v1/uploads/services/banner.jpg");
    await act(async () => {
      container?.querySelector("img")?.dispatchEvent(new Event("error"));
    });

    expect(container?.querySelector("img")).toBeNull();
    expect(container?.textContent).toBe("YC");
  });
});
