import assert from "node:assert/strict";
import test from "node:test";

import {
  buildAuthCallbackPath,
  buildShellLoginUrlForPlatform,
  getSafePlatformAdminReturnUrl,
  getSafeShellReturnPath,
} from "./cross-app.ts";

test("provider admin routes have safe Shell sign-in return URLs", () => {
  const previousShellOrigin = process.env.NEXT_PUBLIC_SHELL_ORIGIN;
  const previousPlatformOrigin = process.env.NEXT_PUBLIC_PLATFORM_ADMIN_ORIGIN;
  process.env.NEXT_PUBLIC_SHELL_ORIGIN = "http://localhost:3000";
  process.env.NEXT_PUBLIC_PLATFORM_ADMIN_ORIGIN = "http://localhost:3002";

  try {
    for (const path of ["/physician-applications", "/physician-setup"]) {
      const returnUrl = `http://localhost:3002${path}`;
      assert.equal(getSafePlatformAdminReturnUrl(returnUrl), returnUrl);

      const loginUrlValue = buildShellLoginUrlForPlatform(returnUrl);
      assert.ok(loginUrlValue);
      const loginUrl = new URL(loginUrlValue);
      assert.equal(loginUrl.origin, "http://localhost:3000");
      assert.equal(loginUrl.pathname, "/auth/login");
      assert.equal(loginUrl.searchParams.get("return_to"), returnUrl);
    }
  } finally {
    if (previousShellOrigin === undefined) {
      delete process.env.NEXT_PUBLIC_SHELL_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_SHELL_ORIGIN = previousShellOrigin;
    }
    if (previousPlatformOrigin === undefined) {
      delete process.env.NEXT_PUBLIC_PLATFORM_ADMIN_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_PLATFORM_ADMIN_ORIGIN = previousPlatformOrigin;
    }
  }
});

test("platform return URLs preserve Blog approval deep links", () => {
  assert.equal(
    getSafePlatformAdminReturnUrl("http://localhost:3002/blog-approval-queue?post_id=blog-post-1"),
    "http://localhost:3002/blog-approval-queue?post_id=blog-post-1",
  );
});

test("platform return URLs preserve safe Commerce filters", () => {
  assert.equal(
    getSafePlatformAdminReturnUrl("http://localhost:3002/commerce/transactions?status=succeeded&page=2"),
    "http://localhost:3002/commerce/transactions?status=succeeded&page=2",
  );
});

test("platform return URLs reject unapproved query data", () => {
  assert.equal(
    getSafePlatformAdminReturnUrl("http://localhost:3002/commerce/transactions?access_token=secret"),
    null,
  );
  assert.equal(
    getSafePlatformAdminReturnUrl("http://localhost:3002/commerce/transactions?search=customer-name"),
    null,
  );
  assert.equal(
    getSafePlatformAdminReturnUrl("http://localhost:3002/commerce/transactions?status=arbitrary-value"),
    null,
  );
  assert.equal(
    getSafePlatformAdminReturnUrl("http://localhost:3002/blog-approval-queue?post_id=post-1&post_id=post-2"),
    null,
  );
});

test("platform return URLs continue rejecting unsafe origins, paths and fragments", () => {
  assert.equal(getSafePlatformAdminReturnUrl("https://attacker.example/commerce"), null);
  assert.equal(getSafePlatformAdminReturnUrl("http://localhost:3002/commerce-elsewhere"), null);
  assert.equal(getSafePlatformAdminReturnUrl("http://localhost:3002/commerce#section"), null);
});

test("individual provider onboarding is a safe Shell login return path", () => {
  const previousShellOrigin = process.env.NEXT_PUBLIC_SHELL_ORIGIN;
  process.env.NEXT_PUBLIC_SHELL_ORIGIN = "http://localhost:3000";

  try {
    assert.equal(
      getSafeShellReturnPath("/onboarding/individual"),
      "/onboarding/individual",
    );
    assert.equal(
      getSafeShellReturnPath("/onboarding/individual?access_token=secret"),
      null,
    );
    assert.equal(
      getSafeShellReturnPath("https://attacker.example/onboarding/individual"),
      null,
    );
    const callback = new URL(
      buildAuthCallbackPath("/onboarding/individual"),
      "http://localhost:3000",
    );
    assert.equal(callback.pathname, "/auth/validate");
    assert.equal(
      callback.searchParams.get("return_to"),
      "http://localhost:3000/onboarding/individual",
    );
  } finally {
    if (previousShellOrigin === undefined) {
      delete process.env.NEXT_PUBLIC_SHELL_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_SHELL_ORIGIN = previousShellOrigin;
    }
  }
});
