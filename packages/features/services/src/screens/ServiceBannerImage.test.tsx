/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { ServiceBannerImage } from "./ServiceBannerImage";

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
    root?.render(
      <ServiceBannerImage
        url={url}
        alt="Yoga class banner"
        fallback={<span>Service initials</span>}
      />,
    );
  });
}

describe("Service Details banner rendering", () => {
  it("renders a persisted relative banner URL", async () => {
    await renderBanner("/api/v1/uploads/services/banner.jpg");

    expect(container?.querySelector("img")?.getAttribute("src")).toBe(
      "/api/v1/uploads/services/banner.jpg",
    );
  });

  it("renders the fallback when the image request fails", async () => {
    await renderBanner("/api/v1/uploads/services/banner.jpg");

    await act(async () => {
      container?.querySelector("img")?.dispatchEvent(new Event("error"));
    });

    expect(container?.querySelector("img")).toBeNull();
    expect(container?.textContent).toBe("Service initials");
  });
});
