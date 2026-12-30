export type RegistrationType = "enterprise" | "individual";
export type FormStatus = "draft" | "in_review" | "published" | "retired" | "archived";
export type FormLifecycle = "draft" | "in_review" | "active" | "inactive" | "retired" | "archived";

export type FieldType =
  | "text"
  | "rich_text"
  | "textarea"
  | "dropdown"
  | "select"
  | "radio"
  | "checkbox"
  | "multiselect"
  | "number"
  | "date"
  | "time"
  | "url"
  | "image"
  | "media_upload"
  | "file"
  | "file_upload"
  | "video"
  | "tags";
export type LegacyFieldType = "email" | "phone";

export type FieldValidation = {
  min_length?: number;
  max_length?: number;
  pattern?: string;
  min?: number;
  max?: number;
};

export type FieldVisibility = {
  field_key: string;
  operator: string;
  value: string | number | boolean | string[];
};

export type FieldFrontendSettings = {
  visibility?: FieldVisibility;
  upload?: {
    allowed_mime_types?: string[];
    allowed_extensions?: string[];
    max_file_size_mb?: number;
    max_size_mb?: number;
    max_files?: number;
  };
  content_visibility?: "published" | "admin_only" | "disabled" | string;
  tooltip?: string;
  step?: number;
  read_only?: boolean;
  admin_only?: boolean;
  [key: string]: unknown;
};

export type FieldCompositeConfig = {
  frontend_settings?: FieldFrontendSettings;
  [key: string]: unknown;
};

export type OnboardingFormOption = {
  value: string;
  label: string;
  position?: number;
};

export type OnboardingFormField = {
  id?: string;
  source?: "core" | "custom";
  core_key?: string;
  stable_key?: string;
  label?: string;
  field_key?: string;
  renderer?: FieldType;
  field_type?: FieldType | LegacyFieldType;
  placeholder?: string;
  help_text?: string;
  required: boolean;
  locked?: boolean;
  visible?: boolean;
  order?: number;
  position?: number;
  options?: OnboardingFormOption[] | string[];
  validation?: FieldValidation;
  composite_config?: FieldCompositeConfig;
};

export type OnboardingFormSection = {
  id?: string;
  stable_key?: string;
  label?: string;
  title?: string;
  order?: number;
  position?: number;
  fields: OnboardingFormField[];
};

export type FormAssignment = {
  profession_codes: string[];
  country_codes: string[];
  specialty_codes: string[];
  domain_codes: string[];
  pillar_codes: string[];
};

export type OnboardingFormDto = {
  id: string;
  name: string;
  description: string;
  entity_type?: "enterprise";
  enterprise_type?: string | null;
  registration_type?: RegistrationType;
  scope?: "global" | "selective" | string;
  status: FormStatus;
  lifecycle?: FormLifecycle;
  is_active?: boolean;
  current_version?: number;
  has_unpublished_changes?: boolean;
  assignment?: FormAssignment;
  draft_version?: OnboardingFormVersion;
  published_version?: OnboardingFormVersion;
  sections: OnboardingFormSection[];
  created_at?: string;
  updated_at?: string;
  published_at?: string | null;
};

export type OnboardingFormListItem = {
  id: string;
  name: string;
  description: string;
  entity_type?: "enterprise";
  enterprise_type?: string | null;
  registration_type?: RegistrationType;
  scope?: "global" | "selective" | string;
  status: FormStatus;
  lifecycle?: FormLifecycle;
  is_active?: boolean;
  current_version?: number;
  sections_count: number;
  fields_count: number;
  assigned_count: number;
  created_at?: string;
  updated_at?: string;
};

export type OnboardingFormListResponse = {
  items: OnboardingFormListItem[];
  pagination?: {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
};

export type OnboardingFormQueryParams = {
  registration_type?: RegistrationType;
  scope?: string;
  status?: FormStatus | "active" | "inactive";
};

export type OnboardingFormListParams = OnboardingFormQueryParams;

export type OnboardingFormPayload = {
  name: string;
  description?: string;
  registration_type: RegistrationType;
  scope?: string;
  status?: FormStatus;
  assignment?: FormAssignment;
  sections: OnboardingFormSection[];
  entity_type?: "enterprise";
  enterprise_type?: string | null;
};

export type CreateOnboardingFormPayload = OnboardingFormPayload;
export type UpdateOnboardingFormPayload = Partial<OnboardingFormPayload> & Pick<OnboardingFormPayload, "name" | "registration_type">;

export type FieldTypeMetadata = {
  renderer: FieldType;
  aliases?: FieldType[];
  value_type?: string;
  validation?: string[];
  upload_types?: string[];
};

export type CoreFieldMetadata = {
  core_key: string;
  application_property?: string;
  label?: string;
  [key: string]: unknown;
};

export type FormAssignmentResponse = {
  configuration_id: string;
  scope: string;
  assignment: FormAssignment;
};

export type OnboardingFormVersion = {
  id: string;
  version: number;
  status?: FormStatus;
  sections: OnboardingFormSection[];
  created_at?: string;
  published_at?: string;
};

export type OnboardingFormAuditEntry = {
  id: string;
  action: string;
  actor?: string;
  created_at?: string;
  before?: unknown;
  after?: unknown;
};

export type OnboardingFormCollection<T> = {
  items: T[];
  pagination?: OnboardingFormListResponse["pagination"];
};

export type OnboardingFormApiErrorBody = {
  detail?: unknown;
  code?: string;
  error_code?: string;
  message?: string;
  conflicting_configuration_id?: string;
  conflicting_form?: OnboardingFormListItem | null;
  [key: string]: unknown;
};
