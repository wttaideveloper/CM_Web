import assert from "node:assert/strict";
import test from "node:test";

import { getMissingEnterpriseProfileFields, shouldShowEnterpriseProfileReminder } from "./enterprise-profile-completion.ts";
import type { EnterpriseDto } from "./types/enterprise.types.ts";

const baseEnterprise = {
  id: "enterprise-1",
  business_short_name: "Test Shop",
  business_legal_name: "Test Shop Legal",
  business_description: "A description",
  business_email: "owner@example.test",
  business_phone: "+1 555 0100",
  business_category: "Dental",
  registered_address: "1 Main Street",
  business_address: "1 Main Street",
  communication_address: "1 Main Street",
  primary_contact_name: "Primary Contact",
  logo_url: "",
  business_images: "",
  status: "active",
} satisfies EnterpriseDto;

test("profile completeness uses the existing editable fields and requires three missing values", () => {
  const missing = getMissingEnterpriseProfileFields({
    ...baseEnterprise,
    business_description: "",
    business_phone: "",
    business_category: "",
  });
  assert.deepEqual(missing, ["description", "phone", "category"]);
  assert.equal(shouldShowEnterpriseProfileReminder({ ...baseEnterprise, business_description: "", business_phone: "", business_category: "" }, true, false), true);
  assert.equal(shouldShowEnterpriseProfileReminder({ ...baseEnterprise, business_description: "", business_phone: "" }, true, false), false);
});

test("registered address satisfies the existing edit form's shared-address fallback", () => {
  const missing = getMissingEnterpriseProfileFields({ ...baseEnterprise, business_address: "" });
  assert.equal(missing.includes("address"), false);
});

test("profile reminder is disabled for unauthorized editors, dismissal, and complete profiles", () => {
  const incomplete = { ...baseEnterprise, business_description: "", business_phone: "", business_category: "" };
  assert.equal(shouldShowEnterpriseProfileReminder(incomplete, false, false), false);
  assert.equal(shouldShowEnterpriseProfileReminder(incomplete, true, true), false);
  assert.equal(shouldShowEnterpriseProfileReminder(baseEnterprise, true, false), false);
});
