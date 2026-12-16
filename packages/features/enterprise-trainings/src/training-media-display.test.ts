import { describe, expect, it } from "vitest";

import {
  extractTrainingMediaItems,
  normalizeTrainingDisplayMedia,
  normalizeTrainingDisplayUrl,
} from "./training-media-display";
import { getTrainingMediaPreviewUrl } from "./training-media-url";

describe("training media display helpers", () => {
  it("extracts media from arrays, JSON strings, comma lists, and records", () => {
    expect(extractTrainingMediaItems(["https://example.test/a.png"])).toEqual([
      { url: "https://example.test/a.png" },
    ]);
    expect(extractTrainingMediaItems(`[{"url":"/api/v1/trainings/upload/a.png","name":"Poster"}]`)).toEqual([
      { url: "/api/v1/trainings/upload/a.png", label: "Poster" },
    ]);
    expect(extractTrainingMediaItems("https://example.test/a.png,https://example.test/b.png")).toEqual([
      { url: "https://example.test/a.png" },
      { url: "https://example.test/b.png" },
    ]);
  });

  it("normalizes stored paths and keeps external media URLs", () => {
    expect(normalizeTrainingDisplayMedia("/api/v1/trainings/upload/poster.png?size=1", "image")).toEqual([
      {
        id: "/api/v1/trainings/upload/poster.png?size=1-0",
        url: "/api/v1/trainings/upload/poster.png?size=1",
        label: "image 1",
      },
    ]);
    expect(normalizeTrainingDisplayMedia("https://example.test/video.mp4", "video")[0]?.url).toBe(
      "https://example.test/video.mp4",
    );
  });

  it("drops unsafe or blank display values", () => {
    expect(normalizeTrainingDisplayMedia("", "document")).toEqual([]);
    expect(normalizeTrainingDisplayMedia("javascript:alert(1)", "url")).toEqual([]);
    expect(normalizeTrainingDisplayUrl(null)).toBeNull();
    expect(normalizeTrainingDisplayUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(
      "data:image/png;base64,iVBORw0KGgo=",
    );
  });

  it("resolves meeting links from composites, arrays, and protocol-less domains", () => {
    expect(normalizeTrainingDisplayUrl({
      meeting_link: "https://zoom.us/j/123456789",
      meeting_provider: "zoom",
      delivery_instructions: "Join ten minutes early.",
    })).toBe("https://zoom.us/j/123456789");
    expect(normalizeTrainingDisplayUrl([{ url: "https://meet.google.com/abc" }])).toBe("https://meet.google.com/abc");
    expect(normalizeTrainingDisplayUrl("zoom.us/j/123456789")).toBe("https://zoom.us/j/123456789");
    expect(normalizeTrainingDisplayUrl({ meetingLink: "meet.google.com/abc" })).toBe("https://meet.google.com/abc");
    // Configured delivery fields can nest a stored composite inside the resolver's outer composite.
    expect(normalizeTrainingDisplayUrl({
      meeting_link: { meeting_link: "https://zoom.us/j/987654321", meeting_provider: "zoom" },
      meeting_provider: "zoom",
    })).toBe("https://zoom.us/j/987654321");
  });

  it("still rejects unsafe URL schemes inside composites", () => {
    expect(normalizeTrainingDisplayUrl({ meeting_link: "javascript:alert(1)" })).toBeNull();
    expect(normalizeTrainingDisplayUrl({ meeting_link: "   " })).toBeNull();
    expect(normalizeTrainingDisplayUrl([])).toBeNull();
  });

  it("does not proxy arbitrary external URLs", () => {
    expect(getTrainingMediaPreviewUrl("https://example.test/image.png")).toBe("https://example.test/image.png");
    expect(getTrainingMediaPreviewUrl("https://example.test/api/v1/trainings/upload/image.png")).toBe(
      "/api/v1/trainings/upload/image.png",
    );
  });
});
