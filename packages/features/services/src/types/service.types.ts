export type AvailabilityScheduleItem = {
  day: string;
  is_available: boolean;
  start_time?: string;
  end_time?: string;
  slot_length?: string;
};

/** Explicit blocked date/time range accepted by the Service API. */
export type ServiceBlockedPeriod = {
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  reason?: string | null;
  /** Preserve backend fields that are not yet surfaced by this UI. */
  [key: string]: unknown;
};

export type ServiceDeliveryMode = "in_person" | "virtual" | "hybrid";

export type ServiceCancellationRules = {
  free_cancellation_hours: number | null;
  refund_percent_before: number | null;
  refund_percent_after: number | null;
  allow_request_after_window: boolean | null;
};

/** Backend-generated availability for one calendar day. */
export type ServiceGeneratedAvailabilityDay = {
  day: string;
  date: string;
  slots: string[];
};

export type ServiceDto = {
  id: string;
  is_consultation?: boolean;
  tenant_id?: string | null;
  enterprise_id: string;
  location_id?: string | null;
  service_name: string;
  service_description: string;
  service_category: string;
  service_price: number;
  duration: number;
  availability_status: boolean;
  service_status: boolean;
  max_participants?: number;
  provider_name?: string;
  provider_user_id?: string;
  tax_class?: string | null;
  instructor_name?: string;
  delivery_format?: string;
  delivery_modes?: ServiceDeliveryMode[];
  cancellation_rules?: ServiceCancellationRules | null;
  cancellation_policy_summary?: string | null;
  venue_instructions?: string | null;
  meeting_provider?: string | null;
  meeting_url?: string | null;
  meeting_passcode?: string | null;
  meeting_instructions?: string | null;
  package_price?: number;
  currency?: string;
  cancellation_policy?: string;
  banner_image?: string | null;
  availability_schedule?: AvailabilityScheduleItem[];
  min_notice_minutes?: number | null;
  max_advance_days?: number | null;
  blocked_periods?: ServiceBlockedPeriod[] | null;
  availability?: ServiceGeneratedAvailabilityDay[];
  /** Backend list aliases retained for compatibility with the OpenAPI list response. */
  description?: string | null;
  category?: string;
  duration_minutes?: number;
  price?: number;
  status?: ServiceStatus;
  rating?: number | null;
  reviews_count?: number;
  reviews?: ServiceReviewPreview[];
};

export type ServiceStatus = "draft" | "active" | "inactive";

export type ServiceListQuery = {
  search?: string;
  tenant_id?: string;
  enterprise_id?: string;
  category?: string;
  location_id?: string;
  status?: ServiceStatus;
  page?: number;
  page_size?: number;
};

export type ServicePaginationMeta = {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
};

export type PaginatedServiceList = {
  items: ServiceDto[];
  pagination: ServicePaginationMeta;
};

/** Approved review preview included with Service detail responses. */
export interface ServiceReviewPreview {
  id: string;
  rating: number;
  comment: string | null;
  reviewer_name: string | null;
  created_at: string | null;
}

export type CreateServicePayload = {
  tenant_id?: string;
  is_consultation?: boolean;
  enterprise_id: string;
  location_id?: string;
  service_name: string;
  service_description: string;
  service_category: string;
  service_price: number;
  duration: number;
  availability_status: boolean;
  service_status: boolean;
  /** Legacy compatibility field; Enterprise Create no longer sends it. */
  requires_approval?: boolean;
  max_participants?: number;
  provider_name?: string;
  provider_user_id?: string;
  tax_class?: string | null;
  instructor_name?: string;
  delivery_format?: string;
  delivery_modes?: ServiceDeliveryMode[];
  cancellation_rules?: ServiceCancellationRules;
  venue_instructions?: string | null;
  meeting_provider?: string | null;
  meeting_url?: string | null;
  meeting_passcode?: string | null;
  meeting_instructions?: string | null;
  package_price?: number;
  currency?: string;
  cancellation_policy?: string;
  banner_image?: string | null;
  availability_schedule?: AvailabilityScheduleItem[];
  min_notice_minutes?: number | null;
  max_advance_days?: number | null;
  blocked_periods?: ServiceBlockedPeriod[] | null;
};

export type UpdateServicePayload = Partial<{
  enterprise_id: string;
  is_consultation: boolean;
  location_id: string;
  service_name: string;
  service_description: string;
  service_category: string;
  service_price: number;
  duration: number;
  availability_status: boolean;
  service_status: boolean;
  requires_approval: boolean;
  max_participants: number;
  provider_name: string;
  provider_user_id: string;
  tax_class: string | null;
  instructor_name: string;
  delivery_format: string;
  delivery_modes?: ServiceDeliveryMode[];
  cancellation_rules?: ServiceCancellationRules;
  venue_instructions?: string | null;
  meeting_provider?: string | null;
  meeting_url?: string | null;
  meeting_passcode?: string | null;
  meeting_instructions?: string | null;
  package_price: number;
  currency: string;
  cancellation_policy: string;
  banner_image: string | null;
  availability_schedule: AvailabilityScheduleItem[];
  min_notice_minutes?: number | null;
  max_advance_days?: number | null;
  blocked_periods?: ServiceBlockedPeriod[] | null;
}>;

export type ServiceListItem = {
  id: string;
  enterpriseId: string;
  name: string;
  description: string;
  category: string;
  price: string;
  duration: string;
  availability: "Available" | "Unavailable";
  status: "Active" | "Inactive" | "Draft";
  enterprise: string;
  bookings: string;
  rating?: number | null;
  reviewsCount?: number;
  bannerImage?: string | null;
};
