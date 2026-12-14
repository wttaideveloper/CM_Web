import { describe, expect, it } from "vitest";

import {
  validateCalendarSyncInvitesQuery,
  validateCalendarSyncItemsQuery,
  validateCalendarSyncOverviewQuery,
  validateCalendarSyncStatusQuery,
} from "./_contract";

describe("Super Admin Calendar Sync query allowlists", () => {
  it("keeps the aggregate overview parameter-free", () => {
    expect(validateCalendarSyncOverviewQuery(new URLSearchParams())).toBeNull();
    expect(validateCalendarSyncOverviewQuery(new URLSearchParams("tenant_id=tenant-1"))).toMatch(/Unsupported/);
  });

  it("accepts only UUID tenant scope for status reads", () => {
    expect(validateCalendarSyncStatusQuery(new URLSearchParams("tenant_id=123e4567-e89b-12d3-a456-426614174000"))).toBeNull();
    expect(validateCalendarSyncStatusQuery(new URLSearchParams("tenant_id=not-a-uuid"))).toMatch(/UUID/);
  });

  it("allowlists documented item and invitation filters", () => {
    expect(validateCalendarSyncItemsQuery(new URLSearchParams("tenant_id=123e4567-e89b-12d3-a456-426614174000&status=failed&page=1&page_size=200"))).toBeNull();
    expect(validateCalendarSyncItemsQuery(new URLSearchParams("status=unknown"))).toMatch(/status/);
    expect(validateCalendarSyncItemsQuery(new URLSearchParams("page_size=201"))).toMatch(/page_size/);
    expect(validateCalendarSyncInvitesQuery(new URLSearchParams("status=sent"))).toBeNull();
    expect(validateCalendarSyncInvitesQuery(new URLSearchParams("status=removed"))).toMatch(/status/);
  });

  it("rejects duplicated parameters before the upstream is contacted", () => {
    expect(validateCalendarSyncItemsQuery(new URLSearchParams("status=failed&status=synced"))).toMatch(/duplicate/);
  });
});
