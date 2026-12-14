"use client";

import { useQuery } from "@tanstack/react-query";
import { getTenantMembers } from "@ihp/enterprise-runtime";

type EventSpeakerSelectProps = {
  value: string;
  speakerUserId?: string | null;
  onChange: (value: string, speakerUserId?: string | null) => void;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
};

const LEGACY_SPEAKER_VALUE = "__legacy_speaker__";

/** Selects an active internal tenant member as the speaker for an Event session. */
export default function EventSpeakerSelect({ value, speakerUserId, onChange, required = false, disabled = false, id, className = "mt-1 h-10 w-full rounded-lg border border-[#d7e5df] bg-white px-3 font-normal outline-none focus:border-[#1f6a58]" }: EventSpeakerSelectProps) {
  const membersQuery = useQuery({ queryKey: ["tenant", "members", "event-speakers"], queryFn: () => getTenantMembers(), staleTime: 30_000, retry: 1 });
  const members = (membersQuery.data ?? []).filter((member) => member.status.trim().toLowerCase() === "active" && member.role.trim().toLowerCase() === "internal_user");
  const selectedMemberIsAvailable = speakerUserId ? members.some((member) => member.userId === speakerUserId) : false;
  const selectValue = speakerUserId ?? (value ? LEGACY_SPEAKER_VALUE : "");
  const prompt = membersQuery.isLoading ? "Loading speakers..." : membersQuery.isError ? "Unable to load speakers" : members.length === 0 ? "No active speakers available" : "Select speaker";
  return <><select id={id} value={selectValue} required={required} disabled={disabled || membersQuery.isLoading || membersQuery.isError || members.length === 0} onChange={(event) => {
    const selected = members.find((member) => member.userId === event.target.value);
    if (selected) {
      onChange(selected.fullName, selected.userId);
      return;
    }
    if (event.target.value === LEGACY_SPEAKER_VALUE) {
      onChange(value, null);
      return;
    }
    onChange("", null);
  }} className={className}><option value="">{prompt}</option>{value ? <option value={LEGACY_SPEAKER_VALUE}>{speakerUserId ? `Keep “${value}” without account` : `${value} (no linked account)`}</option> : null}{speakerUserId && !selectedMemberIsAvailable ? <option value={speakerUserId}>{value || "Assigned speaker"}</option> : null}{members.map((member) => <option key={member.userId} value={member.userId}>{member.fullName}</option>)}</select>{membersQuery.isError ? <button type="button" onClick={() => void membersQuery.refetch()} className="mt-1 text-xs font-semibold text-[#1f6a58] underline">Retry loading speakers</button> : null}</>;
}
