import { describe, expect, it } from "vitest";
import {
  getGatewayRouteOwner,
  getRouteArea,
} from "./route-ownership";

describe("provider application deep-link ownership", () => {
  it("routes legacy Platform Admin provider deep links to Platform Admin", () => {
    const path = "/admin/provider-applications/application-1";

    expect(getRouteArea(path)).toBe("platform");
    expect(getGatewayRouteOwner(path)).toBe("platform-admin");
  });
});
