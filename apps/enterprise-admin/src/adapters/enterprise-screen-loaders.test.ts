import { describe, expect, it } from "vitest";

import { mapEnterpriseServiceSummary } from "./enterprise-screen-loaders";

describe("Enterprise Service summary mapping", () => {
  it("preserves and safely resolves the backend banner path", () => {
    const summary = mapEnterpriseServiceSummary({
      id: "service-1",
      enterprise_id: "enterprise-1",
      service_name: "Yoga class",
      service_description: "A class",
      service_category: "Fitness",
      service_price: 25,
      duration: 60,
      availability_status: true,
      service_status: true,
      banner_image: "/api/v1/uploads/services/79920555b3ee4756a4bd55258cf214e3.jpg",
    });

    expect(summary.bannerImage).toBe(
      "/api/v1/uploads/services/79920555b3ee4756a4bd55258cf214e3.jpg",
    );
  });

  it("maps missing or unsafe banners to null", () => {
    expect(
      mapEnterpriseServiceSummary({
        id: "service-2",
        enterprise_id: "enterprise-1",
        service_name: "Pilates",
        service_description: "A class",
        service_category: "Fitness",
        service_price: 25,
        duration: 60,
        availability_status: true,
        service_status: true,
        banner_image: "/api/v1/uploads/services/../private.jpg",
      }).bannerImage,
    ).toBeNull();
  });
});
