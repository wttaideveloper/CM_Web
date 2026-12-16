import type { MetadataRoute } from "next";

/** Keeps the authenticated Platform Admin portal out of public search indexes. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: "/",
    },
  };
}
