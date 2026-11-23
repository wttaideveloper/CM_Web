import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GroupOwnershipTransferGuidance } from "./GroupOwnershipTransferGuidance";

describe("Group ownership transfer guidance", () => {
  it("starts collapsed with an accessible toggle and no instructions visible", () => {
    const markup = renderToStaticMarkup(<GroupOwnershipTransferGuidance groupId="group-1" role="owner" canTransferOwnership />);

    expect(markup).toContain("How to transfer group ownership");
    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain('aria-controls="group-ownership-transfer-guidance-group-1"');
    expect(markup).not.toContain("Open the Members tab in Group Details.");
  });

  it("keeps role and backend permission guidance separate from the transfer action", () => {
    const ownerMarkup = renderToStaticMarkup(<GroupOwnershipTransferGuidance groupId="group-1" role="owner" canTransferOwnership={false} />);
    const memberMarkup = renderToStaticMarkup(<GroupOwnershipTransferGuidance groupId="group-1" role="member" canTransferOwnership />);

    expect(ownerMarkup).toContain('aria-expanded="false"');
    expect(ownerMarkup).not.toContain("Transfer Ownership and confirm.");
    expect(memberMarkup).not.toContain("Transfer Ownership and confirm.");
  });
});
