import React, { useState } from "react";

export function GroupOwnershipTransferGuidance({ groupId, role, canTransferOwnership }: { groupId: string; role: string | null; canTransferOwnership: boolean | null }) {
  const [expanded, setExpanded] = useState(false);
  const normalizedRole = role?.trim().toLowerCase() ?? "";
  const isOwner = normalizedRole === "owner";
  const contentId = `group-ownership-transfer-guidance-${groupId}`;

  return <section className="mt-3 rounded-lg border border-[#e1ebe6] bg-white" aria-labelledby="group-ownership-transfer-guidance-heading">
    <h3 id="group-ownership-transfer-guidance-heading" className="text-sm font-bold text-[#16332b]">
      <button type="button" aria-expanded={expanded} aria-controls={contentId} onClick={() => setExpanded((current) => !current)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm font-bold text-[#16332b]">
        <span>How to transfer group ownership</span>
        <svg aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
      </button>
    </h3>
    {expanded ? <div id={contentId} className="border-t border-[#e1ebe6] px-3 pb-3 pt-2 text-sm text-[#52736a]">
      {isOwner && canTransferOwnership === true ? <>
        <p>Use the existing Members workflow before leaving the group:</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Open the Members tab in Group Details.</li>
          <li>Find an active, eligible Provider and open that member&apos;s actions menu.</li>
          <li>Select Transfer Ownership and confirm.</li>
        </ol>
        <p className="mt-2">The transfer option is available only while the group is open and the backend marks the Provider as eligible. After a successful transfer, the existing Leave Group control uses the refreshed permissions.</p>
      </> : isOwner ? <p>Your current backend permissions do not expose Transfer Ownership. The existing Leave Group and Withdraw consent controls remain governed by the permissions returned for this group.</p> : <p>The existing Transfer Ownership action is available only to a backend-authorized Group Owner. Admins and ordinary members do not receive that action in this Group Chat.</p>}
    </div> : null}
  </section>;
}
