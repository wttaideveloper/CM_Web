import { describe, expect, it } from "vitest";

import {
  findLinkedBlogCategory,
  isPostLinkedToEntity,
  isUuid,
  resolveBlogCoverImageUrl,
  resolveLinkedAuthoringContext,
  resolveLinkedCategoryId,
} from "./blog-authoring-utils.ts";

const VALID_CATEGORY_ID = "3f2b8c1e-9a4d-4f6e-8b2c-1d5e7a9c0b3f";
const categories = [
  { id: VALID_CATEGORY_ID, name: "Health and Care" },
  { id: "not-a-uuid", name: "Fitness" },
];

describe("isUuid", () => {
  it("accepts canonical v1-v5 UUIDs with surrounding whitespace", () => {
    expect(isUuid(VALID_CATEGORY_ID)).toBe(true);
    expect(isUuid(`  ${VALID_CATEGORY_ID}  `)).toBe(true);
  });

  it("rejects category names, empty values, and malformed UUIDs", () => {
    expect(isUuid("health and care")).toBe(false);
    expect(isUuid("")).toBe(false);
    expect(isUuid(null)).toBe(false);
    expect(isUuid(undefined)).toBe(false);
    expect(isUuid("3f2b8c1e-9a4d-6f6e-8b2c-1d5e7a9c0b3f")).toBe(false);
    expect(isUuid("3f2b8c1e-9a4d-4f6e-cb2c-1d5e7a9c0b3f")).toBe(false);
  });
});

describe("resolveLinkedCategoryId", () => {
  it("matches a linked category label case-insensitively", () => {
    expect(resolveLinkedCategoryId("health and care", categories)).toBe(VALID_CATEGORY_ID);
    expect(resolveLinkedCategoryId("  HEALTH AND CARE  ", categories)).toBe(VALID_CATEGORY_ID);
  });

  it("matches a linked category that is already a UUID", () => {
    expect(resolveLinkedCategoryId(VALID_CATEGORY_ID, categories)).toBe(VALID_CATEGORY_ID);
  });

  it("returns an empty value when the linked label has no Blog category", () => {
    expect(resolveLinkedCategoryId("Cardiology", categories)).toBe("");
    expect(resolveLinkedCategoryId("", categories)).toBe("");
    expect(resolveLinkedCategoryId(null, categories)).toBe("");
  });

  it("never returns a matched category whose id is not a UUID", () => {
    expect(resolveLinkedCategoryId("Fitness", categories)).toBe("");
  });
});

describe("resolveBlogCoverImageUrl", () => {
  const fileId = "d43f0a3c-8b21-4c7e-9f55-2a6b8e1d4c77";

  it("returns an empty value for missing covers", () => {
    expect(resolveBlogCoverImageUrl(null)).toBe("");
    expect(resolveBlogCoverImageUrl(undefined)).toBe("");
    expect(resolveBlogCoverImageUrl("   ")).toBe("");
  });

  it("keeps local data and blob URLs untouched for instant previews", () => {
    expect(resolveBlogCoverImageUrl("data:image/png;base64,abc")).toBe("data:image/png;base64,abc");
    expect(resolveBlogCoverImageUrl("blob:http://localhost/preview")).toBe("blob:http://localhost/preview");
  });

  it("routes absolute and relative blog file URLs through the local proxy", () => {
    expect(resolveBlogCoverImageUrl(`https://marketplace-api.wisdomtoothstage.tech/api/v1/cms/blogs/files/${fileId}`)).toBe(`/api/v1/cms/blogs/files/${fileId}`);
    expect(resolveBlogCoverImageUrl(`/cms/blogs/files/${fileId}`)).toBe(`/api/v1/cms/blogs/files/${fileId}`);
  });

  it("preserves signed query parameters when a URL already carries them", () => {
    expect(resolveBlogCoverImageUrl(`/api/v1/cms/blogs/files/${fileId}?expires=123&signature=abc`)).toBe(`/api/v1/cms/blogs/files/${fileId}?expires=123&signature=abc`);
  });

  it("leaves unrelated URLs unchanged", () => {
    expect(resolveBlogCoverImageUrl("https://example.com/cover.png")).toBe("https://example.com/cover.png");
  });
});

describe("findLinkedBlogCategory", () => {
  it("returns the matching category or null", () => {
    expect(findLinkedBlogCategory("fitness", categories)).toEqual({
      id: "not-a-uuid",
      name: "Fitness",
    });
    expect(findLinkedBlogCategory("Neurology", categories)).toBeNull();
  });
});

describe("isPostLinkedToEntity", () => {
  const ENTITY_ID = "1b9e7f4a-6c2d-4a8b-9f31-2c6d8e0a4b57";

  it("matches a root linked_entity even without custom fields", () => {
    expect(isPostLinkedToEntity({
      module: "trainings",
      linked_entity: { type: "training", id: ENTITY_ID },
    }, "trainings", ENTITY_ID)).toBe(true);
  });

  it("matches metadata persisted in custom_fields when linked_entity is dropped", () => {
    expect(isPostLinkedToEntity({
      module: "products",
      custom_fields: { linked_entity_id: ENTITY_ID, linked_entity_type: "product" },
    }, "products", ENTITY_ID)).toBe(true);
  });

  it("matches metadata persisted in custom_values with a singular module key", () => {
    expect(isPostLinkedToEntity({
      module: "service",
      custom_values: { linked_entity_id: ENTITY_ID, linked_entity_type: "service" },
    }, "services", ENTITY_ID)).toBe(true);
  });

  it("matches an entity UUID when the backend persisted module as general", () => {
    expect(isPostLinkedToEntity({
      module: "general",
      custom_fields: { linked_entity_id: ENTITY_ID.toUpperCase(), linked_entity_type: "training" },
    }, "trainings", ENTITY_ID)).toBe(true);
  });

  it("accepts a post when the backend omits the module but the linked type matches", () => {
    expect(isPostLinkedToEntity({
      module: null,
      custom_fields: { linked_entity_id: ENTITY_ID, linked_entity_type: "event" },
    }, "events", ENTITY_ID)).toBe(true);
  });

  it("rejects other entities and links with a conflicting type", () => {
    expect(isPostLinkedToEntity({
      module: "trainings",
      custom_fields: { linked_entity_id: "other-entity", linked_entity_type: "training" },
    }, "trainings", ENTITY_ID)).toBe(false);
    expect(isPostLinkedToEntity({
      module: "trainings",
      custom_fields: { linked_entity_id: ENTITY_ID, linked_entity_type: "product" },
    }, "trainings", ENTITY_ID)).toBe(false);
  });

  it("keeps a matching UUID and type when the persisted module disagrees", () => {
    expect(isPostLinkedToEntity({
      module: "events",
      custom_fields: { linked_entity_id: ENTITY_ID, linked_entity_type: "training" },
    }, "trainings", ENTITY_ID)).toBe(true);
  });
});

describe("resolveLinkedAuthoringContext", () => {
  const ENTITY_ID = "1b9e7f4a-6c2d-4a8b-9f31-2c6d8e0a4b57";

  it("resolves the authoring module and title from custom fields", () => {
    expect(resolveLinkedAuthoringContext({
      module: "services",
      custom_fields: {
        linked_entity_id: ENTITY_ID,
        linked_entity_type: "service",
        linked_entity_title: "Premium Yoga Mat",
      },
    })).toEqual({ module: "services", entityId: ENTITY_ID, entityTitle: "Premium Yoga Mat" });
  });

  it("falls back to the root linked_entity when custom fields are absent", () => {
    expect(resolveLinkedAuthoringContext({
      module: "trainings",
      linked_entity: { type: "training", id: ENTITY_ID },
    })).toEqual({ module: "trainings", entityId: ENTITY_ID, entityTitle: null });
  });

  it("returns null for posts without a linked entity", () => {
    expect(resolveLinkedAuthoringContext({ module: "general", custom_fields: {} })).toBeNull();
  });
});
