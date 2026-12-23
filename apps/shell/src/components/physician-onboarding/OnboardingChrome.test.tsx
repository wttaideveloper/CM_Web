/** @vitest-environment jsdom */

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({
  pathname: "/onboarding",
  search: "",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { OnboardingChrome } from "./OnboardingChrome";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  navigation.pathname = "/onboarding";
  navigation.search = "";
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

describe("OnboardingChrome sign-in destination", () => {
  it("returns provider-intent sign-ins to individual onboarding", async () => {
    navigation.search = "?intent=provide-services&type=individual";

    await act(async () => root?.render(<OnboardingChrome>Content</OnboardingChrome>));

    const signInLink = Array.from(
      container?.querySelectorAll<HTMLAnchorElement>("a") ?? [],
    ).find((link) => link.textContent === "chrome.signIn");

    expect(signInLink?.getAttribute("href")).toBe(
      "/auth/login?return_to=%2Fonboarding%2Findividual",
    );
  });

  it("keeps the normal sign-in destination for other onboarding choices", async () => {
    await act(async () => root?.render(<OnboardingChrome>Content</OnboardingChrome>));

    const signInLink = Array.from(
      container?.querySelectorAll<HTMLAnchorElement>("a") ?? [],
    ).find((link) => link.textContent === "chrome.signIn");

    expect(signInLink?.getAttribute("href")).toBe("/auth/login");
  });
});
