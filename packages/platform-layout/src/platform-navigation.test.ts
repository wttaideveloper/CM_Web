import assert from "node:assert/strict";
import test from "node:test";

import {
  isCommerceNavigationPath,
  isPlatformNavigationGroupExpanded,
  platformNavigationGroups,
} from "./platform-navigation.ts";

test("Platform navigation exposes the complete Commerce Management section", () => {
  const commerce = platformNavigationGroups.find((group) => group.title === "COMMERCE MANAGEMENT");

  assert.ok(commerce);
  assert.equal(commerce.collapsible, true);
  assert.equal(commerce.icon, "chart");
  assert.deepEqual(commerce.items.map((item) => item.href), [
    "/commerce",
    "/commerce/payment-settings",
    "/commerce/currencies",
    "/commerce/tax",
    "/commerce/transactions",
    "/commerce/refunds",
    "/commerce/settlements",
    "/commerce/wise",
    "/commerce/invoices",
    "/commerce/agreements",
    "/commerce/subscriptions",
    "/commerce/coupons",
    "/commerce/reports",
  ]);

  assert.equal(isCommerceNavigationPath("/dashboard"), false);
  assert.equal(isCommerceNavigationPath("/commerce"), true);
  assert.equal(isCommerceNavigationPath("/commerce/reports"), true);
  assert.equal(isCommerceNavigationPath("/commercehouse"), false);
  assert.equal(isPlatformNavigationGroupExpanded(commerce, "/dashboard", {}), false);
  assert.equal(isPlatformNavigationGroupExpanded(commerce, "/commerce", {}), true);
  assert.equal(isPlatformNavigationGroupExpanded(commerce, "/commerce/reports", { [commerce.title]: false }), false);
});

test("Commerce navigation retains the incoming Blogs & News links", () => {
  const content = platformNavigationGroups.find((group) => group.title === "CONTENT MANAGEMENT");
  assert.deepEqual(content?.items.map(({ href }) => href), [
    "/blog-posts",
    "/blog-engagement",
    "/blog-approval-queue",
    "/blog-forms",
    "/blog-categories",
    "/module-settings",
  ]);
});

test("Platform navigation exposes read-only Calendar Sync monitoring", () => {
  const monitoring = platformNavigationGroups.find((group) => group.title === "MONITORING");
  assert.deepEqual(monitoring?.items, [{ label: "Calendar Sync", href: "/calendar-sync", icon: "integration" }]);
});

test("Platform navigation exposes physician application review and setup", () => {
  const approvalsAndConfig = platformNavigationGroups.find(
    (group) => group.title === "APPROVALS & CONFIG",
  );
  assert.ok(approvalsAndConfig);
  assert.ok(
    approvalsAndConfig.items.some(
      (item) =>
        item.label === "Provider Applications" &&
        item.href === "/physician-applications" &&
        item.icon === "queue",
    ),
  );
  assert.ok(
    approvalsAndConfig.items.some(
      (item) =>
        item.label === "Provider Setup" &&
        item.href === "/physician-setup" &&
        item.icon === "settings",
    ),
  );
});
