import type { CommerceRecord } from "./common.types";

export interface GatewayProviderStatus {
  provider: string;
  label?: string | null;
  active?: boolean | null;
  configured?: boolean | null;
  mode?: string | null;
  webhook_secret_set?: boolean | null;
  publishable_key_set?: boolean | null;
  webhook_url?: string | null;
  webhook_events?: readonly string[] | null;
}

export interface GatewayStatus {
  editable?: boolean | null;
  edit_note?: string | null;
  active_gateway?: string | null;
  active_mode?: string | null;
  providers?: readonly GatewayProviderStatus[] | null;
  assigned_businesses?: Readonly<Record<string, number>> | null;
  base_currency?: string | null;
  exchange_rates?: CommerceRecord | null;
  tax?: CommerceRecord | null;
  jobs?: CommerceRecord | null;
  limits?: CommerceRecord | null;
  risk?: CommerceRecord | null;
  settlement_defaults?: CommerceRecord | null;
  warnings?: readonly string[] | null;
}