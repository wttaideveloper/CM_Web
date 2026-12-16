import { strict as assert } from "node:assert";
import { test } from "vitest";

import {
  blogPostSource,
  canSuperAdminMutatePost,
  isPlatformPost,
  matchesBlogPostSourceFilter,
} from "./platform-blog-governance.ts";

const platformPost = { authorType: "platform", enterprise: "Platform Super Admin", enterpriseId: null };
const enterprisePost = { authorType: "merchant", enterprise: "Calm Clinic", enterpriseId: "enterprise-1" };
const legacyPlatformPost = { enterprise: "Platform Super Admin", enterpriseId: null };
const legacyEnterprisePost = { enterprise: "Calm Clinic", enterpriseId: null };

test("classifies posts from authoritative source metadata", () => {
  assert.equal(blogPostSource(platformPost), "platform");
  assert.equal(blogPostSource(enterprisePost), "enterprise");
  assert.equal(blogPostSource(legacyPlatformPost), "platform");
  assert.equal(blogPostSource(legacyEnterprisePost), "enterprise");
  assert.equal(blogPostSource({ authorType: "PLATFORM" }), "platform");
});

test("Super Admin mutation gate refuses Enterprise posts", () => {
  assert.equal(isPlatformPost(platformPost), true);
  assert.equal(isPlatformPost(enterprisePost), false);
  assert.equal(canSuperAdminMutatePost(platformPost), true);
  assert.equal(canSuperAdminMutatePost(enterprisePost), false);
});

test("Source filter partitions All Posts without mutating source metadata", () => {
  const posts = [platformPost, enterprisePost, legacyPlatformPost, legacyEnterprisePost];
  assert.deepEqual(posts.filter((post) => matchesBlogPostSourceFilter(post, "all")), posts);
  assert.deepEqual(posts.filter((post) => matchesBlogPostSourceFilter(post, "platform")), [platformPost, legacyPlatformPost]);
  assert.deepEqual(posts.filter((post) => matchesBlogPostSourceFilter(post, "enterprise")), [enterprisePost, legacyEnterprisePost]);
});
