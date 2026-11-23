import { beforeEach, describe, expect, it, vi } from "vitest";

const groupChatRequestResponse = vi.hoisted(() => vi.fn());

vi.mock("@ihp/chat-runtime", () => ({ groupChatRequestResponse }));

import { replaceGroupChatMessageReaction } from "./group-chat.service.ts";

const successResponse = () => new Response(null, { status: 204 });

describe("replaceGroupChatMessageReaction", () => {
  beforeEach(() => {
    groupChatRequestResponse.mockReset();
  });

  it("removes the current user's previous reaction before adding the replacement", async () => {
    groupChatRequestResponse.mockResolvedValue(successResponse());

    await replaceGroupChatMessageReaction("group-1", "message-1", "❤️", ["👍"]);

    expect(groupChatRequestResponse.mock.calls.map(([path, init]) => [path, init?.method, init?.body])).toEqual([
      ["/groups/group-1/messages/message-1/reactions?emoji=%F0%9F%91%8D", "DELETE", undefined],
      ["/groups/group-1/messages/message-1/reactions", "PUT", JSON.stringify({ emoji: "❤️" })],
    ]);
    expect(groupChatRequestResponse.mock.calls[0]?.[0]).toContain("?emoji=%F0%9F%91%8D");
  });

  it("removes the same reaction without adding a second reaction", async () => {
    groupChatRequestResponse.mockResolvedValue(successResponse());

    await replaceGroupChatMessageReaction("group-1", "message-1", "👍", ["👍"]);

    expect(groupChatRequestResponse).toHaveBeenCalledTimes(1);
    expect(groupChatRequestResponse.mock.calls[0]?.[1]?.method).toBe("DELETE");
  });

  it("clears duplicate legacy current-user reactions before adding one replacement", async () => {
    groupChatRequestResponse.mockResolvedValue(successResponse());

    await replaceGroupChatMessageReaction("group-1", "message-1", "❤️", ["👍", "❤️", "👍"]);

    expect(groupChatRequestResponse).toHaveBeenCalledTimes(2);
    expect(groupChatRequestResponse.mock.calls[0]?.[0]).toContain("?emoji=%F0%9F%91%8D");
    expect(groupChatRequestResponse.mock.calls[1]?.[0]).toContain("?emoji=%E2%9D%A4%EF%B8%8F");
  });

  it("stops after a failed removal and does not falsely add the replacement", async () => {
    const failure = new Error("remove failed");
    groupChatRequestResponse.mockRejectedValueOnce(failure);

    await expect(replaceGroupChatMessageReaction("group-1", "message-1", "❤️", ["👍"])).rejects.toMatchObject({ status: 0 });
    expect(groupChatRequestResponse).toHaveBeenCalledTimes(1);
  });

  it("does not hide an add failure after a successful removal", async () => {
    const failure = new Error("add failed");
    groupChatRequestResponse.mockResolvedValueOnce(successResponse()).mockRejectedValueOnce(failure);

    await expect(replaceGroupChatMessageReaction("group-1", "message-1", "❤️", ["👍"])).rejects.toMatchObject({ status: 0 });
    expect(groupChatRequestResponse).toHaveBeenCalledTimes(2);
  });
});
