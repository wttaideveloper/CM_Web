import type { CommerceDateRangeParams, CommercePageParams } from "./common.types";

/** Public ISO 3166 country catalog used for shipping and buyer location fields. */
export interface CommerceCountry {
  code: string;
  name: string;
}

export interface CommerceCountryListResponse {
  items: readonly CommerceCountry[];
}

export interface CurrencyResponse {
  code: string;
  name: string;
  symbol?: string | null;
  decimals: number;
  is_active: boolean;
  is_base?: boolean;
  min_amount?: string | null;
  max_amount?: string | null;
  sort_order?: number;
}

export interface CurrencyListResponse {
  base_currency: string;
  items: readonly CurrencyResponse[];
  total: number;
}

export interface EnterpriseCurrencySettings {
  enterprise_id: string;
  tenant_id: string;
  allowed_currencies: readonly string[] | null;
  settlement_currency: string;
  base_currency: string;
}

export interface EnterpriseCurrencySettingsUpdate {
  allowed_currencies?: readonly string[] | null;
  settlement_currency?: string;
}

export interface RateResponse {
  base_currency: string;
  quote_currency: string;
  rate: string;
  source: string;
  pinned?: boolean;
  updated_at?: string | null;
}

export interface RateListResponse {
  base_currency: string;
  items: readonly RateResponse[];
  total: number;
}

export interface RateHistoryEntry {
  id: string;
  base_currency: string;
  quote_currency: string;
  rate: string;
  source: string;
  provider?: string | null;
  pinned?: boolean;
  created_by?: string | null;
  note?: string | null;
  created_at: string;
}

export interface RateHistoryParams extends CommercePageParams, CommerceDateRangeParams {
  quote?: string;
}

export interface RateHistoryResponse {
  items: readonly RateHistoryEntry[];
  total: number;
  /** Older/deployed responses may omit the echoed request page. */
  page?: number;
  /** Older/deployed responses may omit the echoed request page size. */
  page_size?: number;
}

export interface CurrencyConversionResponse {
  amount: string;
  from_currency: string;
  to_currency: string;
  rate: string;
  converted: string;
  rate_updated_at?: string | null;
}
