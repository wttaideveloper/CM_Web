import React, { type RefObject } from "react";

type Props = {
  senderName: string;
  isOwnMessage: boolean;
  isEdited: boolean;
  isPinned: boolean;
  unavailable: boolean;
  createdAt: string;
  compactTime: string;
  fullTime: string;
  readStatusEligible: boolean;
  hasReadStatus: boolean;
  readStatusOpen: boolean;
  readStatusTick: string;
  readStatusTickClass: string;
  readStatusTriggerRef: RefObject<HTMLButtonElement | null>;
  onToggleReadStatus: () => void;
};

export default function GroupChatMessageHeader({ senderName, isOwnMessage, isEdited, isPinned, unavailable, createdAt, compactTime, fullTime, readStatusEligible, hasReadStatus, readStatusOpen, readStatusTick, readStatusTickClass, readStatusTriggerRef, onToggleReadStatus }: Props) {
  return <div className={`mb-0.5 flex min-w-0 flex-wrap items-start gap-x-1.5 gap-y-0.5 text-[11px] leading-4 ${isOwnMessage ? "text-[#d8f3e4]" : "text-[#7f9d94]"}`}>
    <span title={senderName} className="min-w-[8rem] max-w-full flex-[1_1_12rem] break-words line-clamp-2 font-semibold">{senderName}</span>
    <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
      {isEdited ? <span className="shrink-0 italic">Edited</span> : null}
      {isPinned && !unavailable ? <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${isOwnMessage ? "bg-[#d8f3e4] text-[#16332b]" : "bg-[#e8f6ee] text-[#1f6a58]"}`}>Pinned</span> : null}
      <span className="flex shrink-0 items-center gap-1">
        <time dateTime={createdAt} title={fullTime} aria-label={`Sent ${fullTime}`}>{compactTime}</time>
        {readStatusEligible && hasReadStatus ? <button ref={readStatusTriggerRef} type="button" aria-label="View message info" title={`View message info. Sent ${fullTime}`} aria-expanded={readStatusOpen} onClick={onToggleReadStatus} className={`rounded px-0.5 text-[14px] font-bold leading-none transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8f3e4] ${readStatusTickClass}`}>{readStatusTick}</button> : null}
      </span>
    </div>
  </div>;
}
