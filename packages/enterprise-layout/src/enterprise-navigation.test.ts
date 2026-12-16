import assert from "node:assert/strict";
import test from "node:test";

// @ts-expect-error Node's native TypeScript test runner loads this module by its .ts filename.
import { enterpriseNavigationGroups } from "./enterprise-navigation.ts";

test("Finance navigation exposes Enterprise Payments, Refunds, Invoices, Settlements, Reports and Tax Profile", () => {
  const finance = enterpriseNavigationGroups.find((group) => group.title === "FINANCE");
  assert.deepEqual(finance?.items.map(({ label, href, owner }) => ({ label, href, owner })), [
    { label: "Payments", href: "/admin/finance/payments", owner: "enterprise-admin" },
    { label: "Refunds", href: "/admin/finance/refunds", owner: "enterprise-admin" },
    { label: "Invoices", href: "/admin/finance/invoices", owner: "enterprise-admin" },
    { label: "Settlements", href: "/admin/finance/settlements", owner: "enterprise-admin" },
    { label: "Agreements", href: "/admin/finance/agreements", owner: "enterprise-admin" },
    { label: "Subscriptions", href: "/admin/finance/subscriptions", owner: "enterprise-admin" },
    { label: "Coupons", href: "/admin/finance/coupons", owner: "enterprise-admin" },
    { label: "Reports", href: "/admin/finance/reports", owner: "enterprise-admin" },
    { label: "Tax Profile", href: "/admin/finance/tax-profile", owner: "enterprise-admin" },
  ]);
});

test("Finance navigation retains Enterprise Blogs & News navigation", () => {
  const content = enterpriseNavigationGroups.find((group) => group.title === "CONTENT MANAGEMENT");
  assert.deepEqual(content?.items.map(({ label, href }) => ({ label, href })), [
    { label: "My Posts", href: "/admin/my-blogs" },
  ]);
});

test("Unified Calendar follows My Trainings in the listing navigation", () => {
  const listings = enterpriseNavigationGroups.find((group) => group.title === "MY LISTINGS");
  assert.deepEqual(listings?.items.map(({ label, href }) => ({ label, href })), [
    { label: "My Products", href: "/admin/products" },
    { label: "My Services", href: "/admin/services" },
    { label: "My Events", href: "/admin/events" },
    { label: "My Trainings", href: "/admin/trainings" },
    { label: "Calendar", href: "/admin/calendar" },
  ]);
});
