import React from "react";
import type { GroupChatMessageReadStatus, GroupChatReadSummary } from "./group-chat/group-chat.types";

/** Props for the aggregate and detailed Group Chat read-status popup content. */
export interface GroupChatReadStatusContentProps {
  readSummary: GroupChatReadSummary | null;
  readStatus: GroupChatMessageReadStatus | null;
  readStatusLoading: boolean;
  readStatusError: boolean;
  readStatusNames: readonly string[];
  onRetryReadStatus: () => void;
}

function ReadStatusMembers({ readStatusNames, readCount }: { readStatusNames: readonly string[]; readCount: number | null }) {
  if (readStatusNames.length > 0) {
    return <div className="mt-2 text-xs text-[#52736a]"><p className="font-semibold">Read by</p><ul className="mt-1 list-disc space-y-0.5 pl-4">{readStatusNames.map((name, index) => <li key={`${name}-${index}`}>{name}</li>)}</ul></div>;
  }

  return readCount === 0 ? <p className="mt-1 text-xs text-[#52736a]">No members have read this message yet.</p> : <p className="mt-1 text-xs text-[#52736a]">Reader names unavailable.</p>;
}

function DetailedReadStatus({ readStatus, readStatusError, readStatusNames, includeAggregate, aggregateReadCount }: Pick<GroupChatReadStatusContentProps, "readStatus" | "readStatusError" | "readStatusNames"> & { includeAggregate: boolean; aggregateReadCount?: number | null }) {
  if (!readStatus) return null;

  return <div className="mt-2 text-sm">
    {readStatusError ? <p className="mb-1 text-xs text-[#7a271a]" role="alert">Unable to refresh read status. Showing the last confirmed status.</p> : null}
    {includeAggregate ? <><p className="font-semibold">{readStatus.label}</p><p className="text-xs text-[#52736a]">{readStatus.seen_by_count} of {readStatus.recipient_count} recipients read</p></> : null}
    <ReadStatusMembers readStatusNames={readStatusNames} readCount={includeAggregate ? readStatus.seen_by_count : aggregateReadCount ?? null} />
  </div>;
}

/** Renders aggregate read counts immediately and authorized reader details when available. */
export function GroupChatReadStatusContent({ readSummary, readStatus, readStatusLoading, readStatusError, readStatusNames, onRetryReadStatus }: GroupChatReadStatusContentProps) {
  if (readSummary) {
    return <div className="mt-2 text-sm">
      <p className="font-semibold">{readSummary.all_read ? "Read by all recipients" : "Not read by all recipients"}</p>
      <p className="text-xs text-[#52736a]">{readSummary.read_count} of {readSummary.recipient_count} recipients read</p>
      {readStatusLoading && !readStatus ? <p className="mt-2 text-xs text-[#52736a]">Loading reader details...</p> : readStatus ? <DetailedReadStatus readStatus={readStatus} readStatusError={readStatusError} readStatusNames={readStatusNames} includeAggregate={false} aggregateReadCount={readSummary.read_count} /> : readStatusError ? <div className="mt-2 text-xs text-[#7a271a]" role="alert"><p>Reader details are unavailable. Aggregate counts remain available.</p><button type="button" onClick={onRetryReadStatus} className="mt-1 font-semibold underline">Try again</button></div> : null}
    </div>;
  }

  if (readStatusLoading && !readStatus) return <p className="mt-2 text-sm text-[#52736a]">Loading read status...</p>;
  if (readStatus) return <DetailedReadStatus readStatus={readStatus} readStatusError={readStatusError} readStatusNames={readStatusNames} includeAggregate />;
  if (readStatusError) return <div className="mt-2 text-sm text-[#7a271a]" role="alert"><p>Read status is unavailable for this message.</p><button type="button" onClick={onRetryReadStatus} className="mt-1 font-semibold underline">Try again</button></div>;
  return null;
}
