import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { formatGroupChatManagementTimestamp } from "./group-chat-timestamps";
import type { GroupChatDetails } from "./group-chat/group-chat.types";

vi.mock("@ihp/auth", () => ({ useAuth: vi.fn() }));
vi.mock("@tanstack/react-query", () => ({
  useMutation: vi.fn(() => ({ isPending: false, isError: false, error: null, mutate: vi.fn(), reset: vi.fn() })),
  useQuery: vi.fn(() => ({ isPending: false, isError: false, data: null, refetch: vi.fn() })),
  useQueryClient: vi.fn(() => ({})),
}));
vi.mock("react-i18next", () => ({ useTranslation: vi.fn(() => ({ t: (value: string) => value })) }));
vi.mock("./group-chat/group-chat.service", () => ({
  GroupChatApiError: class MockGroupChatApiError extends Error {},
}));
vi.mock("./GroupChatMessages", () => ({ default: () => null }));
vi.mock("./GroupChatAvatar", () => ({ GroupAvatarDisplay: () => null, GroupAvatarPicker: () => null, useGroupAvatarPreview: vi.fn(() => ({ previewUrl: null, selectFile: vi.fn(), clearPreview: vi.fn() })) }));
vi.mock("./GroupChatRealtimeSubscription", () => ({ useGroupChatRealtimeSubscription: vi.fn() }));
vi.mock("./GroupOwnershipTransferGuidance", () => ({ GroupOwnershipTransferGuidance: () => null }));
vi.mock("./EventGroupInvitePanel", () => ({ default: () => null }));
vi.mock("./group-chat/event-group.service", () => ({ listEventGroupGroups: vi.fn() }));
vi.mock("./group-chat/event-group.queries", () => ({ eventGroupQueryKeys: {} }));

let GroupDetailsOverview: typeof import("./GroupChatWorkspace").GroupDetailsOverview;
let scrollGroupDetailsToTop: typeof import("./GroupChatWorkspace").scrollGroupDetailsToTop;

const group = (created_at: string | null): GroupChatDetails => ({
  id: "group-1",
  name: "Wellness Group",
  description: null,
  kind: "program",
  context_type: "training",
  context_id: "training-1",
  context_name: "Wellness Training",
  status: "open",
  created_at,
  member_count: 3,
  max_members: 50,
  pending_invitation_count: 0,
  unread_count: 0,
  last_message: null,
  last_message_at: null,
  owner_name: "Owner",
  owner_user_id: "owner-1",
  avatar_url: null,
  admins_only_posting: false,
  muted: false,
  pinned: false,
  is_archived: false,
  legal_hold: false,
  visibility_notice: null,
  emergency_notice: null,
  my_role: "member",
  permissions: {
    can_post: true,
    can_edit_group: false,
    can_change_settings: false,
    can_invite: false,
    can_view_members: false,
    can_view_pending_invitations: false,
    can_remove_members: false,
    can_make_admin: false,
    can_remove_admin: false,
    can_mute_members: false,
    can_hide_messages: false,
    can_pin_messages: false,
    can_close: false,
    can_reopen: false,
    can_transfer_ownership: false,
    can_reassign_owner: false,
    can_leave: true,
    can_withdraw_consent: false,
    can_view_audit: false,
    can_set_legal_hold: false,
    can_report: false,
    can_mute_group: false,
  },
  training_title: "Wellness Training",
  owner: null,
});

describe("Group overview creation timestamp", () => {
  beforeAll(async () => {
    vi.stubGlobal("React", React);
    ({ GroupDetailsOverview, scrollGroupDetailsToTop } = await import("./GroupChatWorkspace"));
  });

  it("renders the authoritative created_at in browser-local date and time", () => {
    const createdAt = "2026-11-12T13:35:00Z";
    const markup = renderToStaticMarkup(<GroupDetailsOverview group={group(createdAt)} groupId="group-1" userScope="user-1" ownerResolution={{ state: "unavailable" }} ownerRosterState="unavailable" />);
    expect(markup).toContain("Created On");
    expect(markup).toContain(formatGroupChatManagementTimestamp(createdAt, { missingLabel: "Date unavailable" }));
  });

  it("uses a neutral fallback for missing or invalid timestamps", () => {
    const missingMarkup = renderToStaticMarkup(<GroupDetailsOverview group={group(null)} groupId="group-1" userScope="user-1" ownerResolution={{ state: "unavailable" }} ownerRosterState="unavailable" />);
    const invalidMarkup = renderToStaticMarkup(<GroupDetailsOverview group={group("not-a-date")} groupId="group-1" userScope="user-1" ownerResolution={{ state: "unavailable" }} ownerRosterState="unavailable" />);
    expect(missingMarkup).toContain("Date unavailable");
    expect(invalidMarkup).toContain("Date unavailable");
  });

  it("scrolls only the Group Details target to the top", () => {
    const scrollIntoView = vi.fn();
    scrollGroupDetailsToTop({ scrollIntoView } as unknown as HTMLElement);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    scrollGroupDetailsToTop(null);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
