import assert from "node:assert/strict";
import test from "node:test";
import { GroupChatNameValidationIncompleteError, hasDuplicateGroupChatName, hasDuplicateGroupChatNameAcrossPages, normalizeGroupChatNameForComparison } from "./group-chat-models.ts";

const page = (items: Array<{ id: string; name: string }>, pageNumber: number, total: number, totalPages: number) => ({
  items,
  pagination: { page: pageNumber, total, total_pages: totalPages },
});

test("normalizes Group names by trimming and comparing case-insensitively", () => {
  assert.equal(normalizeGroupChatNameForComparison("  Wellness Cohort  "), "wellness cohort");
  assert.equal(hasDuplicateGroupChatName([{ id: "group-1", name: " Wellness Cohort " }], "wellness cohort"), true);
  assert.equal(hasDuplicateGroupChatName([{ id: "training-group", name: "Wellness Cohort" }], "Wellness Cohort"), true);
  assert.equal(hasDuplicateGroupChatName([{ id: "event-group", name: "Wellness Cohort" }], "Wellness Cohort"), true);
  assert.equal(hasDuplicateGroupChatName([{ id: "group-1", name: "Wellness Cohort" }], "Different context name"), false);
});

test("allows a rename to retain the current Group name while blocking another Group name", () => {
  const groups = [{ id: "current", name: "Training Group" }, { id: "other", name: "Other Group" }];
  assert.equal(hasDuplicateGroupChatName(groups, " training group ", "current"), false);
  assert.equal(hasDuplicateGroupChatName(groups, " OTHER GROUP ", "current"), true);
});

test("checks every paginated result before reporting a duplicate", async () => {
  const requestedPages: number[] = [];
  const duplicate = await hasDuplicateGroupChatNameAcrossPages("Target Group", async (pageNumber) => {
    requestedPages.push(pageNumber);
    return page(pageNumber === 1 ? [{ id: "first", name: "First Group" }] : [{ id: "target", name: "Target Group" }], pageNumber, 2, 2);
  });
  assert.equal(duplicate, true);
  assert.deepEqual(requestedPages, [1, 2]);
});

test("rejects an incomplete paginated response instead of claiming uniqueness", async () => {
  await assert.rejects(
    () => hasDuplicateGroupChatNameAcrossPages("Target Group", async () => page([{ id: "first", name: "First Group" }], 1, 2, 1)),
    GroupChatNameValidationIncompleteError,
  );
});

test("propagates a failed authorized list request", async () => {
  await assert.rejects(
    () => hasDuplicateGroupChatNameAcrossPages("Target Group", async () => { throw new Error("request failed"); }),
    /request failed/,
  );
});
