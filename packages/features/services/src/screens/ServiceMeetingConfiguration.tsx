"use client";

import { useQuery } from "@tanstack/react-query";
import React from "react";

import {
  SERVICE_MEETING_PROVIDERS,
  type ServiceMeetingProvider,
  type ServiceMeetingProvidersLoader,
  type ServiceMeetingProvidersResponse,
  type ServiceMeetingSettings,
} from "../service-meeting.models";
import {
  validateMeetingInstructions,
  validateMeetingProvider,
  validateMeetingUrl,
} from "../service-validation";
import type { ServiceDeliveryMode } from "../types/service.types";

const MEETING_PROVIDERS_QUERY_KEY = ["enterprise", "meeting-integrations", "providers"] as const;

const providerLabels: Record<ServiceMeetingProvider, string> = {
  zoom: "Zoom",
  google_meet: "Google Meet",
  teams: "Microsoft Teams",
};

/** Queries the Enterprise meeting-provider contract for Service form options. */
export function useServiceMeetingProviders(loader?: ServiceMeetingProvidersLoader) {
  return useQuery({
    queryKey: MEETING_PROVIDERS_QUERY_KEY,
    queryFn: ({ signal }) => loader!(signal),
    enabled: Boolean(loader),
    staleTime: 15_000,
    retry: false,
  });
}

/** Props for the shared Service meeting configuration section. */
export type ServiceMeetingConfigurationProps = {
  deliveryMode: ServiceDeliveryMode | "";
  autoGenerate: boolean;
  meetingProvider: string;
  meetingUrl: string;
  meetingPasscode: string;
  meetingInstructions: string;
  providers?: ServiceMeetingProvidersResponse;
  providersPending?: boolean;
  providersError?: unknown;
  serviceSettings?: ServiceMeetingSettings | null;
  serviceSettingsLoaded: boolean;
  serviceSettingsError?: string | null;
  canEdit: boolean;
  allowAutomaticGeneration: boolean;
  hasAttemptedSubmit: boolean;
  onAutoGenerateChange: (value: boolean) => void;
  onMeetingProviderChange: (value: string) => void;
  onMeetingUrlChange: (value: string) => void;
  onMeetingPasscodeChange: (value: string) => void;
  onMeetingInstructionsChange: (value: string) => void;
};

function isVirtualDeliveryMode(value: ServiceDeliveryMode | ""): boolean {
  return value === "virtual" || value === "hybrid";
}

function inputClass(): string {
  return "mt-1.5 h-[46px] w-full rounded-xl border border-[#d7e5df] bg-white px-3.5 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-60";
}

function textAreaClass(): string {
  return "mt-1.5 min-h-24 w-full resize-none rounded-xl border border-[#d7e5df] bg-white px-3.5 py-3 text-sm text-[#06201c] outline-none placeholder:text-[#8ca69e] focus:border-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-60";
}

function providerStatusLabel(status: string): string {
  return status.replaceAll("_", " ");
}

function providerLabel(
  provider: ServiceMeetingProvider,
  providers?: ServiceMeetingProvidersResponse,
): string {
  return providers?.items.find((item) => item.provider === provider)?.label ?? providerLabels[provider];
}

/** Renders the shared manual and automatic Service meeting configuration UI. */
export function ServiceMeetingConfiguration({
  deliveryMode,
  autoGenerate,
  meetingProvider,
  meetingUrl,
  meetingPasscode,
  meetingInstructions,
  providers,
  providersPending = false,
  providersError,
  serviceSettings,
  serviceSettingsLoaded,
  serviceSettingsError,
  canEdit,
  allowAutomaticGeneration,
  hasAttemptedSubmit,
  onAutoGenerateChange,
  onMeetingProviderChange,
  onMeetingUrlChange,
  onMeetingPasscodeChange,
  onMeetingInstructionsChange,
}: ServiceMeetingConfigurationProps) {
  if (!isVirtualDeliveryMode(deliveryMode)) return null;

  const meetingUrlError = validateMeetingUrl(meetingUrl);
  const meetingProviderError = validateMeetingProvider(meetingProvider);
  const meetingInstructionsError = validateMeetingInstructions(meetingInstructions);
  const connectedProviders = providers?.items.filter((provider) => provider.status === "connected") ?? [];
  const currentProvider = SERVICE_MEETING_PROVIDERS.find((provider) => provider === meetingProvider);
  const selectedProvider = providers?.items.find((provider) => provider.provider === meetingProvider);
  const defaultProvider = providers?.default_provider;
  const automaticDisabled = !canEdit || !allowAutomaticGeneration || providersPending || !serviceSettingsLoaded;
  const manualDisabled = !canEdit || !serviceSettingsLoaded;
  const connectionStatus = serviceSettings?.connection_status ?? selectedProvider?.status ?? null;
  const defaultLabel = defaultProvider ? providerLabel(defaultProvider, providers) : null;
  const currentProviderLabel = selectedProvider?.label ?? (currentProvider ? providerLabels[currentProvider] : null);

  return (
    <section className="grid gap-4 rounded-2xl border border-[#edf3f0] bg-[#f9fcfa] p-4 md:col-span-2" aria-label="Meeting configuration">
      {allowAutomaticGeneration ? (
        <label className="flex items-start gap-3 md:col-span-2">
          <input
            type="checkbox"
            checked={autoGenerate}
            onChange={(event) => onAutoGenerateChange(event.target.checked)}
            disabled={automaticDisabled}
            className="mt-1 h-4 w-4 rounded border-[#b8cec5] text-[#1f6a58] focus:ring-[#1f6a58] disabled:opacity-60"
          />
          <span>
            <span className="text-sm font-bold text-[#06201c]">Automatic meeting generation</span>
            <span className="mt-1 block text-xs leading-5 text-[#52736a]">Generate a meeting for each eligible confirmed virtual appointment. Existing booking meetings are not changed.</span>
          </span>
        </label>
      ) : null}

      {autoGenerate && allowAutomaticGeneration ? (
        <div className="grid gap-3 md:col-span-2">
          <label className="block">
            <span className="text-sm font-bold text-[#06201c]">Connected meeting provider</span>
            <select
              value={meetingProvider}
              onChange={(event) => onMeetingProviderChange(event.target.value)}
              disabled={automaticDisabled}
              className={inputClass()}
            >
              <option value="">Enterprise default{defaultLabel ? ` (${defaultLabel})` : ""}</option>
              {!providers ? SERVICE_MEETING_PROVIDERS.map((provider) => <option key={provider} value={provider}>{providerLabels[provider]}</option>) : connectedProviders.map((provider) => <option key={provider.provider} value={provider.provider}>{provider.label}</option>)}
              {providers && currentProvider && !connectedProviders.some((provider) => provider.provider === currentProvider) ? <option value={currentProvider}>{currentProviderLabel} ({providerStatusLabel(connectionStatus ?? "not_connected")})</option> : null}
            </select>
            {hasAttemptedSubmit && meetingProviderError ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{meetingProviderError}</p> : null}
          </label>
          <p className="text-xs text-[#52736a]">The selected provider creates appointment links automatically. A manual link remains the backend fallback if generation is unavailable.</p>
          {connectionStatus ? <p className="text-xs text-[#52736a]">Connection: {providerStatusLabel(connectionStatus)}.</p> : null}
          {providersError ? <p className="text-xs font-semibold text-[#b42318]" role="alert">Meeting provider status could not be loaded. Open Enterprise Settings &gt; Meetings to verify the connection.</p> : null}
          {!providersPending && connectedProviders.length === 0 ? <p className="rounded-xl border border-[#e8d9a8] bg-[#fffaf0] px-3 py-2 text-xs font-semibold text-[#805900]">No meeting provider is connected. Connect Zoom, Google Meet or Microsoft Teams in Enterprise Settings &gt; Meetings. Any previously saved manual fallback remains available to eligible bookings.</p> : null}
          {serviceSettingsError ? <p className="text-xs font-semibold text-[#b42318]" role="alert">{serviceSettingsError}</p> : null}
        </div>
      ) : (
        <>
          <p className="text-xs text-[#52736a] md:col-span-2">Use a reusable meeting link for bookings. These fields remain available as a fallback when automatic generation is enabled.</p>
          <label className="block">
            <span className="text-sm font-bold text-[#06201c]">Meeting provider</span>
            <input value={meetingProvider} onChange={(event) => onMeetingProviderChange(event.target.value)} disabled={manualDisabled} className={inputClass()} placeholder="Provider name" />
            {hasAttemptedSubmit && meetingProviderError ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{meetingProviderError}</p> : null}
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[#06201c]">Meeting URL</span>
            <input value={meetingUrl} onChange={(event) => onMeetingUrlChange(event.target.value)} disabled={manualDisabled} className={inputClass()} placeholder="https://..." type="url" />
            {hasAttemptedSubmit && meetingUrlError ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{meetingUrlError}</p> : null}
          </label>
          <label className="block">
            <span className="text-sm font-bold text-[#06201c]">Meeting passcode</span>
            <input value={meetingPasscode} onChange={(event) => onMeetingPasscodeChange(event.target.value)} disabled={manualDisabled} className={inputClass()} />
          </label>
          <label className="block md:col-span-2">
            <span className="text-sm font-bold text-[#06201c]">Meeting instructions</span>
            <textarea value={meetingInstructions} onChange={(event) => onMeetingInstructionsChange(event.target.value)} disabled={manualDisabled} className={textAreaClass()} />
            {hasAttemptedSubmit && meetingInstructionsError ? <p className="mt-1.5 text-xs font-semibold text-[#b42318]" role="alert">{meetingInstructionsError}</p> : null}
          </label>
          {serviceSettingsError ? <p className="text-xs font-semibold text-[#b42318] md:col-span-2" role="alert">{serviceSettingsError}</p> : null}
          {!canEdit ? <p className="text-xs font-semibold text-[#52736a] md:col-span-2">Meeting settings are read-only for this role.</p> : null}
        </>
      )}
    </section>
  );
}
