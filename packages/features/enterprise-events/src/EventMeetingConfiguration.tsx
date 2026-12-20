"use client";

import { useState } from "react";
import { ConfirmationDialog } from "@ihp/ui";
import type { MeetingProvider, MeetingProviderStatus, MeetingProvidersResponse } from "@ihp/enterprise-settings";
import { isProtectedMeetingLink } from "./event-meeting-link";

export type EventMeetingConfigurationValue = {
  provider: MeetingProvider | null;
  autoGenerate: boolean;
  manualLink: string;
};

export type EventMeetingSummary = EventMeetingConfigurationValue & {
  eligible: boolean;
  providerLabel: string;
  protectedManualLink: boolean;
};

export type EventMeetingConfigurationProps = {
  mode: "create" | "edit";
  value: EventMeetingConfigurationValue;
  providers?: MeetingProvidersResponse;
  providersLoading?: boolean;
  providersError?: boolean;
  persistedProvider?: MeetingProvider | null;
  providerFieldLabel?: string;
  manualLinkFieldLabel?: string;
  providerRequired?: boolean;
  manualLinkRequired?: boolean;
  onChange: (value: EventMeetingConfigurationValue) => void;
  error?: string | null;
};

export function usableMeetingProvider(item: MeetingProviderStatus | undefined): boolean {
  return Boolean(item && item.status === "connected" && item.platform_enabled && item.configured);
}

export function meetingProviderLabel(provider: MeetingProvider | null, providers?: MeetingProvidersResponse): string {
  if (!provider) return "Enterprise default";
  return providers?.items.find((item) => item.provider === provider)?.label ?? provider;
}

export function defaultEventMeetingConfiguration(providers: MeetingProvidersResponse): EventMeetingConfigurationValue {
  const defaultProvider = providers.default_provider;
  const usableDefault = defaultProvider && usableMeetingProvider(providers.items.find((item) => item.provider === defaultProvider));
  return {
    provider: null,
    autoGenerate: Boolean(providers.auto_generate && usableDefault),
    manualLink: "",
  };
}

export function summarizeEventMeeting(value: EventMeetingConfigurationValue, providers?: MeetingProvidersResponse): EventMeetingSummary {
  return {
    ...value,
    eligible: true,
    providerLabel: meetingProviderLabel(value.provider, providers),
    protectedManualLink: isProtectedMeetingLink(value.manualLink),
  };
}

export function buildEventMeetingUpdate(mode: "create" | "edit", value: EventMeetingConfigurationValue, initial: EventMeetingConfigurationValue, explicitManualClear: boolean): { provider?: MeetingProvider | null; auto_generate?: boolean; manual_link?: string | null } {
  if (mode === "create") return { provider: value.provider, auto_generate: value.autoGenerate, manual_link: value.autoGenerate ? null : value.manualLink };
  const update: { provider?: MeetingProvider | null; auto_generate?: boolean; manual_link?: string | null } = {};
  if (value.provider !== initial.provider) update.provider = value.provider;
  if (value.autoGenerate !== initial.autoGenerate) update.auto_generate = value.autoGenerate;
  if (value.manualLink !== initial.manualLink) update.manual_link = value.autoGenerate && explicitManualClear ? null : value.manualLink;
  return update;
}

export default function EventMeetingConfiguration({ mode, value, providers, providersLoading = false, providersError = false, persistedProvider, providerFieldLabel = "Meeting provider", manualLinkFieldLabel = "Manual meeting URL", providerRequired = false, manualLinkRequired = false, onChange, error }: EventMeetingConfigurationProps) {
  const [confirmClearManual, setConfirmClearManual] = useState(false);
  const options = providers?.items.filter(usableMeetingProvider) ?? [];
  const unavailableProvider = persistedProvider && !options.some((item) => item.provider === persistedProvider)
    ? providers?.items.find((item) => item.provider === persistedProvider)
    : undefined;
  const protectedManualLink = isProtectedMeetingLink(value.manualLink);
  const canEnableAutomatic = !protectedManualLink;

  const setValue = (patch: Partial<EventMeetingConfigurationValue>) => onChange({ ...value, ...patch });
  const enableAutomatic = () => {
    if (value.autoGenerate || !canEnableAutomatic) return;
    if (value.manualLink.trim()) { setConfirmClearManual(true); return; }
    setValue({ autoGenerate: true, manualLink: "" });
  };

  return <section aria-label="Event meeting configuration" className="mt-5 rounded-2xl border border-[#d7e5df] bg-[#f9fcfa] p-4">
    <div>
      <h3 className="text-base font-bold text-[#06201c]">Meeting configuration</h3>
      <p className="mt-1 text-sm text-[#52736a]">Configure the whole Event meeting. Individual sessions can have separate meeting links.</p>
    </div>
    {providersLoading ? <p role="status" className="mt-3 text-sm text-[#52736a]">Loading connected meeting providers...</p> : null}
    {providersError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">Connected meeting providers could not be loaded. You can still save a manual meeting link.</p> : null}
    <label className="mt-4 flex items-start gap-3 text-sm font-semibold text-[#06201c]">
      <input type="checkbox" className="mt-1 h-4 w-4" checked={value.autoGenerate} disabled={!canEnableAutomatic || providersLoading} onChange={(event) => event.target.checked ? enableAutomatic() : setValue({ autoGenerate: false })} />
      <span>Generate the meeting automatically on Event publication.<span className="mt-1 block text-xs font-normal text-[#52736a]">A meeting link will be generated automatically when this event is published. No manual link is required.</span>{protectedManualLink ? <span className="mt-1 block text-xs font-normal text-[#b42318]">The existing meeting link is protected and cannot be cleared here.</span> : null}</span>
    </label>
    <label className="mt-4 block text-sm font-semibold text-[#06201c]">{providerFieldLabel}{providerRequired ? " *" : ""}
      <select className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal text-[#06201c]" value={value.provider ?? ""} onChange={(event) => setValue({ provider: event.target.value ? event.target.value as MeetingProvider : null })}>
        <option value="">Enterprise default</option>
        {unavailableProvider ? <option value={unavailableProvider.provider} disabled>{unavailableProvider.label} (currently unavailable)</option> : null}
        {options.map((item) => <option key={item.provider} value={item.provider}>{item.label}</option>)}
      </select>
      {value.provider && unavailableProvider ? <span className="mt-1 block text-xs font-normal text-[#b42318]">Reconnect this provider before changing its meeting settings.</span> : null}
    </label>
    {!value.autoGenerate ? <label className="mt-4 block text-sm font-semibold text-[#06201c]">{manualLinkFieldLabel}{manualLinkRequired ? " *" : ""}
      <input type="url" required={manualLinkRequired} className="mt-1.5 h-11 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-normal text-[#06201c]" value={protectedManualLink ? "" : value.manualLink} placeholder="https://..." onChange={(event) => setValue({ manualLink: event.target.value })} />
      <span className="mt-1 block text-xs font-normal text-[#52736a]">A connected meeting account is not required for a manual link.</span>
    </label> : null}
    {error ? <p role="alert" className="mt-3 text-sm font-semibold text-[#b42318]">{error}</p> : null}
    <ConfirmationDialog open={confirmClearManual} title="Switch to automatic generation?" description="The existing manual meeting link will be cleared before automatic generation is enabled." confirmLabel="Clear link and continue" destructive onConfirm={() => { setValue({ autoGenerate: true, manualLink: "" }); setConfirmClearManual(false); }} onCancel={() => setConfirmClearManual(false)} />
    {mode === "create" && value.autoGenerate ? <p className="mt-3 text-xs text-[#52736a]">The Event will be created first and these settings will be saved before you publish it. No meeting is generated while creating the draft.</p> : null}
  </section>;
}
