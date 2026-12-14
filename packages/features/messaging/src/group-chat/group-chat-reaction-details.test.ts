import { beforeEach, describe, expect, it, vi } from "vitest";

const groupChatRequestResponse = vi.hoisted(() => vi.fn());

vi.mock("@ihp/chat-runtime", () => ({ groupChatRequestResponse }));

import { getGroupChatMessageReactionDetails } from "./group-chat.service.ts";

const GROUP_ID = "ebf4aaab-6d70-4aa1-8faa-bca7dfb9b867";
const MESSAGE_ID = "95a2d2a3-5ad7-47c4-99d2-831d4ed0de6c";
const USER_ID = "ac0fda4a-92b0-42aa-800f-54d18044c979";

const response = (overrides: Record<string, unknown> = {}) => new Response(JSON.stringify({
  message_id: MESSAGE_ID,
  counts: { "👍": 1 },
  items: [{ user_id: USER_ID, emoji: "👍", reacted_at: "2026-12-08T10:00:00Z", display_name: "Provider One" }],
  total: 1,
  page: 2,
  page_size: 1,
  ...overrides,
}), { status: 200, headers: { "Content-Type": "application/json" } });

describe("Group Chat reaction identity service", () => {
  beforeEach(() => {
    groupChatRequestResponse.mockReset();
  });

  it("requests the deployed paginated endpoint and preserves Backend identity data", async () => {
    groupChatRequestResponse.mockResolvedValue(response());

    const result = await getGroupChatMessageReactionDetails(GROUP_ID, MESSAGE_ID, { emoji: "👍", page: 2, pageSize: 1 });

    expect(result).toEqual(expect.objectContaining({ message_id: MESSAGE_ID, total: 1, page: 2, page_size: 1 }));
    expect(result.items[0]).toEqual(expect.objectContaining({ user_id: USER_ID, emoji: "👍", display_name: "Provider One" }));
    expect(groupChatRequestResponse).toHaveBeenCalledWith(`/groups/${GROUP_ID}/messages/${MESSAGE_ID}/reactions?emoji=%F0%9F%91%8D&page=2&page_size=1`, expect.objectContaining({ method: "GET" }));
  });

  it("allows nullable display names without inventing an identity", async () => {
    groupChatRequestResponse.mockResolvedValue(response({ items: [{ user_id: USER_ID, emoji: "👍", reacted_at: "2026-12-08T10:00:00Z", display_name: null }] }));

    const result = await getGroupChatMessageReactionDetails(GROUP_ID, MESSAGE_ID);

    expect(result.items[0]?.display_name).toBeNull();
    expect(groupChatRequestResponse).toHaveBeenCalledWith(`/groups/${GROUP_ID}/messages/${MESSAGE_ID}/reactions?page=1&page_size=50`, expect.anything());
  });

  it("rejects invalid IDs and unsupported pagination before making a request", async () => {
    await expect(getGroupChatMessageReactionDetails("group-1", MESSAGE_ID)).rejects.toMatchObject({ status: 422 });
    await expect(getGroupChatMessageReactionDetails(GROUP_ID, MESSAGE_ID, { pageSize: 201 })).rejects.toMatchObject({ status: 422 });
    expect(groupChatRequestResponse).not.toHaveBeenCalled();
  });
});
