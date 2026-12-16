import assert from "node:assert/strict";
import test from "node:test";
import { formatGroupChatManagementTimestamp } from "./group-chat-timestamps.ts";
import { buildSecureMessageReviewHistory, normalizeSecureMessageReviewVersions } from "./secure-message-review-history.ts";

const editorOne = "24444513-e398-4d0c-9a6d-ee9da7fa19da";
const editorTwo = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const members = [
  { user_id: editorOne, name: "Provider One", membership_status: "active" },
  { user_id: editorTwo, name: "Inactive Person", membership_status: "removed" },
];

test("orders edits chronologically and resolves names from the authorized Group roster", () => {
  const versions = normalizeSecureMessageReviewVersions([
    { version: 2, edited_at: "2026-11-22T12:00:00Z", edited_by: editorTwo, content_before: "First edit", content_after: "Second edit" },
    { version: 1, edited_at: "2026-11-22T11:00:00Z", edited_by: editorOne, content_before: "Original", content_after: "First edit" },
  ], members);

  assert.deepEqual(versions.map((version) => version.versionNumber), [1, 2]);
  assert.equal(versions[0].editorName, "Provider One");
  assert.equal(versions[1].editorName, "Inactive Person");
  assert.equal(versions[0].previousContent, "Original");
  assert.equal(versions[1].updatedContent, "Second edit");
});

test("preserves explicit snapshots and does not fabricate intermediate content", () => {
  const versions = normalizeSecureMessageReviewVersions([
    { version: 3, edited_by: "unknown-editor", content: "Recorded snapshot", edited_at: "not-a-date" },
    { edited_by: "unknown-editor" },
  ]);

  assert.equal(versions[0].contentSnapshot, "Recorded snapshot");
  assert.equal(versions[0].previousContent, undefined);
  assert.equal(versions[1].versionNumber, null);
  assert.equal(versions[1].previousContent, undefined);
  assert.equal(formatGroupChatManagementTimestamp(versions[0].editedAt, { missingLabel: "Timestamp unavailable" }), "Timestamp unavailable");
});

test("keeps the authoritative original and current snapshots around each returned edit", () => {
  const versions = normalizeSecureMessageReviewVersions([{ version: 1, content_before: "Original", content_after: "Edited" }]);
  const history = buildSecureMessageReviewHistory({ content: "Original", current_content: "Edited", created_at: "2026-11-22T10:00:00Z" }, versions);

  assert.deepEqual(history.map((entry) => entry.kind), ["original", "edit", "current"]);
  assert.equal(history[0].kind === "original" ? history[0].content : null, "Original");
  assert.equal(history[2].kind === "current" ? history[2].content : null, "Edited");
});
