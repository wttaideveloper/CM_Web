// @vitest-environment jsdom
import React, { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import type { UseQueryResult } from "@tanstack/react-query";
import { GroupChatContextFilters } from "./EnterpriseGroupChatScreen";
import type { GroupChatContextOptionsResponse } from "./group-chat/group-chat.types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("react-i18next", () => ({ useTranslation: vi.fn(() => ({ t: (key: string, values?: Record<string, string>) => {
  const copy: Record<string, string> = {
    "contextFilters.label": "Group filters",
    "contextFilters.contextType": "Context type",
    "contextFilters.allContexts": "All contexts",
    "contextFilters.training": "Training",
    "contextFilters.event": "Event",
    "contextFilters.contextItem": "Specific context",
    "contextFilters.allTrainings": "All Trainings",
    "contextFilters.allEvents": "All Events",
    "contextFilters.selectTypeFirst": "Select context",
    "contextFilters.clear": "Clear filters",
    "contextFilters.summarySpecific": `${values?.contextType ?? ""} · ${values?.contextName ?? ""}`,
  };
  return copy[key] ?? key;
} })) }));

const contextOptionsQuery = (data?: GroupChatContextOptionsResponse) => ({
  data,
  isPending: false,
  isError: false,
  isSuccess: Boolean(data),
  refetch: vi.fn(),
} as unknown as UseQueryResult<GroupChatContextOptionsResponse, Error>);

describe("Group Chat context filter accordion", () => {
  it("starts closed with a keyboard-accessible header and keeps the controls out of the collapsed markup", () => {
    const markup = renderToStaticMarkup(<GroupChatContextFilters contextOptionsQuery={contextOptionsQuery({ items: [], total: 0 })} contextType="" contextId="" hasActiveFilters={false} onContextType={vi.fn()} onContextId={vi.fn()} onClearFilters={vi.fn()} />);

    expect(markup).toContain("Group filters");
    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain('aria-controls="group-chat-context-filters-panel"');
    expect(markup).not.toContain("Context type");
    expect(markup).not.toContain("<select");
  });

  it("shows the active context summary while collapsed", () => {
    const markup = renderToStaticMarkup(<GroupChatContextFilters contextOptionsQuery={contextOptionsQuery({ items: [{ context_type: "training", context_id: "11111111-1111-4111-8111-111111111111", context_name: "Paytest2", group_count: 1 }], total: 1 })} contextType="training" contextId="11111111-1111-4111-8111-111111111111" hasActiveFilters onContextType={vi.fn()} onContextId={vi.fn()} onClearFilters={vi.fn()} />);

    expect(markup).toContain("Training · Paytest2");
    expect(markup).toContain('aria-label="Training · Paytest2"');
    expect(markup).toContain('aria-expanded="false"');
  });

  it("opens and closes from the native button activation without changing filter props", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    act(() => { root.render(<GroupChatContextFilters contextOptionsQuery={contextOptionsQuery({ items: [], total: 0 })} contextType="event" contextId="" hasActiveFilters onContextType={vi.fn()} onContextId={vi.fn()} onClearFilters={vi.fn()} />); });
    const toggle = container.querySelector("button");
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector("select")).toBeNull();
    act(() => { toggle?.click(); });
    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector("select")).not.toBeNull();
    expect(container.textContent).toContain("Clear filters");
    act(() => { toggle?.click(); });
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector("select")).toBeNull();
    act(() => { root.unmount(); });
  });
});
