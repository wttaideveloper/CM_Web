import assert from "node:assert/strict";
import test from "node:test";

import { isEnterpriseOnboardingExemptRoute } from "./enterprise-route-access.ts";

test("only the account profile route remains available before Enterprise setup", () => {
  assert.equal(isEnterpriseOnboardingExemptRoute("/admin/profile"), true);
  assert.equal(isEnterpriseOnboardingExemptRoute("/admin/dashboard"), false);
  assert.equal(isEnterpriseOnboardingExemptRoute("/admin/enterprise"), false);
  assert.equal(isEnterpriseOnboardingExemptRoute("/admin/events"), false);
});
