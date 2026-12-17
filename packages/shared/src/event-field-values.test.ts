import assert from "node:assert/strict";
import test from "node:test";

import {
  formatEventFieldValue,
  humanizeEventFieldCode,
  parseEventFieldValue,
} from "./event-field-values.ts";

const labels = {
  missing: "Not provided",
  yes: "Yes",
  no: "No",
  unavailable: "Value unavailable",
  linkAvailable: "Link available",
};

test("formats configured choices using saved option labels", () => {
  assert.equal(
    formatEventFieldValue(
      ["vegetarian", "vegan"],
      {
        renderer: "checkbox_group",
        options: [
          { value: "vegetarian", label: "Vegetarian" },
          { value: "vegan", label: "Vegan" },
        ],
      },
      labels,
    ),
    "Vegetarian, Vegan",
  );
});

test("humanizes legacy comma-separated choice codes and booleans", () => {
  assert.equal(
    formatEventFieldValue(
      "in_person, hybrid",
      { renderer: "multi_select" },
      labels,
    ),
    "In Person, Hybrid",
  );
  assert.equal(formatEventFieldValue(false, {}, labels), "No");
});

test("formats dates and numeric values without exposing JSON or API identifiers", () => {
  assert.equal(
    formatEventFieldValue(
      "2026-12-17",
      { renderer: "date" },
      labels,
      "en-US",
    ),
    "Dec 17, 2026",
  );
  assert.equal(
    formatEventFieldValue(
      '{"name":"Morning session","id":"opaque-id"}',
      {},
      labels,
    ),
    "Morning session",
  );
  assert.equal(
    formatEventFieldValue("not-a-number", { value_type: "number" }, labels),
    "Value unavailable",
  );
});

test("parses structured values but preserves ordinary text and humanizes field codes", () => {
  assert.deepEqual(parseEventFieldValue('["one","two"]'), ["one", "two"]);
  assert.equal(parseEventFieldValue("ordinary text"), "ordinary text");
  assert.equal(humanizeEventFieldCode("registration_open_at"), "Registration Open At");
});
