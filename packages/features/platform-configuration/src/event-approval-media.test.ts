import { describe, expect, it } from "vitest";

import { approvalEventMediaUrls, getApprovalEventMediaKind } from "./event-approval-media";

describe("getApprovalEventMediaKind", () => {
  it("uses configured renderers and field names to classify media", () => {
    expect(getApprovalEventMediaKind("file_upload", "Event Schedule Brochure", "schedule_brochure", null)).toBe("document");
    expect(getApprovalEventMediaKind("text", "Venue Photographs", "venue_photographs", null)).toBe("image");
    expect(getApprovalEventMediaKind(null, "Event Highlights", "event_highlights", "https://media.example.test/highlights.mp4")).toBe("video");
    expect(getApprovalEventMediaKind("text", "Official Event Website", "website", "https://example.test")).toBeNull();
  });
});

describe("approvalEventMediaUrls", () => {
  it("reads either comma-separated strings or saved string arrays", () => {
    expect(approvalEventMediaUrls(" https://example.test/a.pdf, https://example.test/b.pdf ")).toEqual([
      "https://example.test/a.pdf",
      "https://example.test/b.pdf",
    ]);
    expect(approvalEventMediaUrls([" https://example.test/a.pdf ", "", "https://example.test/b.pdf"])).toEqual([
      "https://example.test/a.pdf",
      "https://example.test/b.pdf",
    ]);
  });
});
