import assert from "node:assert/strict";
import test from "node:test";

import { buildServiceUpstreamPath } from "./service-proxy.contract";

test("allows only the established Service collection, detail and booking paths", () => {
  assert.equal(buildServiceUpstreamPath([]), "/api/v1/services/");
  assert.equal(buildServiceUpstreamPath(["uploads"]), "/api/v1/uploads/");
  assert.equal(buildServiceUpstreamPath(["service-1"]), "/api/v1/services/service-1");
  assert.equal(buildServiceUpstreamPath(["service-1", "booking-settings"]), "/api/v1/services/service-1/booking-settings");
  assert.equal(buildServiceUpstreamPath(["service-1", "available-slots"]), "/api/v1/services/service-1/available-slots");
  assert.equal(buildServiceUpstreamPath(["service-1", "unexpected"]), null);
  assert.equal(buildServiceUpstreamPath(["service-1", "booking-settings", "extra"]), null);
});
