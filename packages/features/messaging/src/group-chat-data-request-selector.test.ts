import assert from "node:assert/strict";
import test from "node:test";
import { getGroupDataRequestSelectPresentation } from "./group-chat-data-request-selector.ts";

test("keeps All Groups in the native select and caps long lists at twelve visible options", () => {
  for (const availableGroupCount of [5, 12, 13, 30]) {
    const presentation = getGroupDataRequestSelectPresentation(availableGroupCount + 1);
    assert.equal(presentation.size, availableGroupCount + 1 > 12 ? 12 : 0);
    assert.equal(presentation.scrollable, availableGroupCount + 1 > 12);
  }
});
