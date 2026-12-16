import { describe, expect, it } from "vitest";

import { canManageEnterpriseArticles } from "./article-permissions";

const providerRoles = { tenantRole: "internal_user" } as never;
const enterpriseAdminRoles = { tenantRole: "tenant_owner" } as never;

describe("article authoring permissions", () => {
  it("denies unknown or loading authorization state", () => {
    expect(canManageEnterpriseArticles(null, true)).toBe(false);
    expect(canManageEnterpriseArticles(null, false)).toBe(false);
  });

  it("denies Provider authoring while allowing Enterprise Admin authoring", () => {
    expect(canManageEnterpriseArticles(providerRoles, false)).toBe(false);
    expect(canManageEnterpriseArticles(enterpriseAdminRoles, false)).toBe(true);
  });
});
