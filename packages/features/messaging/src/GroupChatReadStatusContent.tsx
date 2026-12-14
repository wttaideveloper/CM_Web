import React from "react";
import { formatGroupChatManagementTimestamp } from "./group-chat-timestamps";
import type { GroupChatReadStatusMember } from "./group-chat-models";
import type { GroupChatMessageReadStatus, GroupChatReadSummary } from "./group-chat/group-chat.types";

/** Props for the aggregate and detailed Group Chat read-status popup content. */
export interface GroupChatReadStatusContentProps {
  readSummary: GroupChatReadSummary | null;
  readStatus: GroupChatMessageReadStatus | null;
  readStatusLoading: boolean;
  readStatusError: boolean;
  readStatusNames: readonly string[];
  readStatusMembers?: readonly GroupChatReadStatusMember[];
  onRetryReadStatus: () => void;
}

function ReadStatusMembers({ readStatusNames, readStatusMembers, readCount }: { readStatusNames: readonly string[]; readStatusMembers: readonly GroupChatReadStatusMember[]; readCount: number | null }) {
  if (readStatusMembers.length > 0 || readStatusNames.length > 0) {
    return <div className="mt-2 text-xs text-[#52736a]"><p className="font-semibold">Read by</p><ul className="mt-1 list-disc space-y-0.5 pl-4">{readStatusMembers.length > 0 ? readStatusMembers.map((member) => <li key={member.user_id}><span>{member.name}</span>{member.read_at ? <time dateTime={member.read_at} className="ml-1 text-[11px] text-[#7f9d94]">({member.read_at_is_approximate ? "Read around" : "Read at"} {formatGroupChatManagementTimestamp(member.read_at, { missingLabel: "" })})</time> : null}</li>) : readStatusNames.map((name, index) => <li key={`${name}-${index}`}>{name}</li>)}</ul></div>;
  }

  return readCount === 0 ? <p className="mt-1 text-xs text-[#52736a]">No members have read this message yet.</p> : <p className="mt-1 text-xs text-[#52736a]">Reader names unavailable.</p>;
}

function DetailedReadStatus({ readStatus, readStatusError, readStatusNames, readStatusMembers, includeAggregate, aggregateReadCount }: Pick<GroupChatReadStatusContentProps, "readStatus" | "readStatusError" | "readStatusNames" | "readStatusMembers"> & { includeAggregate: boolean; aggregateReadCount?: number | null }) {
  if (!readStatus) return null;

  return <div className="mt-2 text-sm">
    {readStatusError ? <p className="mb-1 text-xs text-[#7a271a]" role="alert">Unable to refresh read status. Showing the last confirmed status.</p> : null}
    {includeAggregate ? <><p className="font-semibold">{readStatus.label}</p><p className="text-xs text-[#52736a]">{readStatus.seen_by_count} of {readStatus.recipient_count} recipients read</p></> : null}
    <ReadStatusMembers readStatusNames={readStatusNames} readStatusMembers={readStatusMembers ?? []} readCount={includeAggregate ? readStatus.seen_by_count : aggregateReadCount ?? null} />
  </div>;
}

/** Renders aggregate read counts immediately and authorized reader details when available. */
export function GroupChatReadStatusContent({ readSummary, readStatus, readStatusLoading, readStatusError, readStatusNames, readStatusMembers = [], onRetryReadStatus }: GroupChatReadStatusContentProps) {
  if (readSummary) {
    return <div className="mt-2 text-sm">
      <p className="font-semibold">{readSummary.all_read ? "Read by all recipients" : "Not read by all recipients"}</p>
      <p className="text-xs text-[#52736a]">{readSummary.read_count} of {readSummary.recipient_count} recipients read</p>
      {readStatusLoading && !readStatus ? <p className="mt-2 text-xs text-[#52736a]">Loading reader details...</p> : readStatus ? <DetailedReadStatus readStatus={readStatus} readStatusError={readStatusError} readStatusNames={readStatusNames} readStatusMembers={readStatusMembers} includeAggregate={false} aggregateReadCount={readSummary.read_count} /> : readStatusError ? <div className="mt-2 text-xs text-[#7a271a]" role="alert"><p>Reader details are unavailable. Aggregate counts remain available.</p><button type="button" onClick={onRetryReadStatus} className="mt-1 font-semibold underline">Try again</button></div> : null}
    </div>;
  }

  if (readStatusLoading && !readStatus) return <p className="mt-2 text-sm text-[#52736a]">Loading read status...</p>;
  if (readStatus) return <DetailedReadStatus readStatus={readStatus} readStatusError={readStatusError} readStatusNames={readStatusNames} readStatusMembers={readStatusMembers} includeAggregate />;
  if (readStatusError) return <div className="mt-2 text-sm text-[#7a271a]" role="alert"><p>Read status is unavailable for this message.</p><button type="button" onClick={onRetryReadStatus} className="mt-1 font-semibold underline">Try again</button></div>;
  return null;
}
