export const SERVICE_MEETING_PROVIDERS = ["zoom", "google_meet", "teams"] as const;
export type ServiceMeetingProvider = (typeof SERVICE_MEETING_PROVIDERS)[number];

export const SERVICE_MEETING_CONNECTION_STATUSES = ["not_connected", "connected", "reconnect_needed"] as const;
export type ServiceMeetingConnectionStatus = (typeof SERVICE_MEETING_CONNECTION_STATUSES)[number];

/** Connected-provider summary returned by the Enterprise Meeting Integrations contract. */
export type ServiceMeetingProviderOption = {
  provider: ServiceMeetingProvider;
  label: string;
  platform_enabled: boolean;
  configured: boolean;
  can_connect: boolean;
  status: ServiceMeetingConnectionStatus;
  account_email: string | null;
  account_name: string | null;
  connected_at: string | null;
  is_default: boolean;
};

/** Enterprise meeting-provider configuration used by Service forms. */
export type ServiceMeetingProvidersResponse = {
  items: ServiceMeetingProviderOption[];
  default_provider: ServiceMeetingProvider | null;
  auto_generate: boolean;
};

/** Loads the current Enterprise meeting-provider configuration. */
export type ServiceMeetingProvidersLoader = (signal?: AbortSignal) => Promise<ServiceMeetingProvidersResponse>;

/** Returns whether a value is supported by the Service meeting settings endpoint. */
export function isServiceMeetingProvider(value: string): value is ServiceMeetingProvider {
  return SERVICE_MEETING_PROVIDERS.includes(value as ServiceMeetingProvider);
}

export type ServiceMeetingSettings = {
  service_id: string;
  virtual: boolean;
  provider: ServiceMeetingProvider | null;
  provider_label: string | null;
  auto_generate: boolean;
  connection_status: string;
  manual_link: string | null;
  manual_passcode: string | null;
  manual_instructions: string | null;
  shared_per_slot: boolean;
  failed_upcoming: number;
};

export type ServiceMeetingSettingsUpdate = Partial<{
  provider: ServiceMeetingProvider | null;
  auto_generate: boolean | null;
  manual_link: string | null;
  manual_passcode: string | null;
  manual_instructions: string | null;
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`The Service meeting ${field} is malformed.`);
  }
  return value;
}

function nullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  return requiredString(value, field);
}

function booleanValue(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`The Service meeting ${field} is malformed.`);
  }
  return value;
}

function providerValue(value: unknown, field: string): ServiceMeetingProvider {
  if (!SERVICE_MEETING_PROVIDERS.includes(value as ServiceMeetingProvider)) {
    throw new Error(`The Service meeting ${field} is malformed.`);
  }
  return value as ServiceMeetingProvider;
}

function nullableProvider(value: unknown, field: string): ServiceMeetingProvider | null {
  if (value === null || value === undefined) return null;
  return providerValue(value, field);
}

function nonNegativeInteger(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new Error(`The Service meeting ${field} is malformed.`);
  }
  return value;
}

export function normalizeServiceMeetingSettings(value: unknown): ServiceMeetingSettings {
  if (!isRecord(value)) {
    throw new Error("The Service meeting settings response is malformed.");
  }

  return {
    service_id: requiredString(value.service_id, "service_id"),
    virtual: booleanValue(value.virtual, "virtual"),
    provider: nullableProvider(value.provider, "provider"),
    provider_label: nullableString(value.provider_label, "provider_label"),
    auto_generate: booleanValue(value.auto_generate, "auto_generate"),
    connection_status: requiredString(value.connection_status, "connection_status"),
    manual_link: nullableString(value.manual_link, "manual_link"),
    manual_passcode: nullableString(value.manual_passcode, "manual_passcode"),
    manual_instructions: nullableString(value.manual_instructions, "manual_instructions"),
    shared_per_slot: booleanValue(value.shared_per_slot, "shared_per_slot"),
    failed_upcoming: nonNegativeInteger(value.failed_upcoming, "failed_upcoming"),
  };
}
