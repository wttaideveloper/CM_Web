import assert from "node:assert/strict";
import test from "node:test";

import { formatInvoiceSnapshotFields } from "./enterprise-invoice-details.ts";

test("formats invoice billing snapshots into address fields", () => {
  const fields = formatInvoiceSnapshotFields({
    name: "James.j.s",
    email: "jamuna2580james+14@gmail.com",
    address_line1: "2/112 pungavadi main road manjini",
    address_line2: "",
    city: "Attur",
    state: "Tamil Nadu",
    postal_code: "636141",
    country: "AU",
    tax_id: "",
    is_business: false,
  });

  assert.deepEqual(fields, [
    { label: "Name", value: "James.j.s" },
    { label: "Email", value: "jamuna2580james+14@gmail.com" },
    { label: "Address line 1", value: "2/112 pungavadi main road manjini" },
    { label: "City", value: "Attur" },
    { label: "State", value: "Tamil Nadu" },
    { label: "Postal code", value: "636141" },
    { label: "Country", value: "AU" },
    { label: "Business account", value: "No" },
  ]);
});

test("formats seller snapshot fields and humanizes unknown keys", () => {
  const fields = formatInvoiceSnapshotFields({
    name: null,
    state: null,
    tax_id: null,
    address: null,
    country: "IN",
    tax_id_label: "Tax ID",
  });

  assert.deepEqual(fields, [
    { label: "Country", value: "IN" },
    { label: "Tax ID label", value: "Tax ID" },
  ]);
});
