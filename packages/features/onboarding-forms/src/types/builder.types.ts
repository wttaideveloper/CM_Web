import type {
  FieldCompositeConfig,
  FieldType,
  FieldValidation,
  LegacyFieldType,
  FormAssignment,
  FormStatus,
  RegistrationType,
} from "./onboarding-form.types";

export type BuilderFieldType = FieldType | LegacyFieldType;

export type BuilderOption = {
  value: string;
  label: string;
};

export type BuilderField = {
  id: string;
  order: number;
  label: string;
  field_key: string;
  field_type: BuilderFieldType;
  renderer?: BuilderFieldType;
  placeholder: string;
  help_text: string;
  required: boolean;
  locked: boolean;
  visible: boolean;
  options: string[];
  optionItems?: BuilderOption[];
  source?: "core" | "custom";
  core_key?: string;
  stable_key?: string;
  validation?: FieldValidation;
  composite_config?: FieldCompositeConfig;
};

export type BuilderSection = {
  id: string;
  title: string;
  order: number;
  fields: BuilderField[];
  stable_key?: string;
};

export type BuilderForm = {
  name: string;
  description: string;
  entity_type: "enterprise";
  enterprise_type: string | null;
  registration_type: RegistrationType;
  status: FormStatus;
  scope?: string;
  assignment?: FormAssignment;
  sections: BuilderSection[];
};

export type FieldDraft = {
  label: string;
  field_key: string;
  field_type: BuilderFieldType;
  placeholder: string;
  help_text: string;
  required: boolean;
  visible: boolean;
  optionsText: string;
  optionItems: BuilderOption[];
  source?: "core" | "custom";
  core_key?: string;
  validation: FieldValidation;
  visibilityFieldKey: string;
  visibilityOperator: string;
  visibilityValue: string;
  tooltip: string;
  step: string;
  contentVisibility: string;
  uploadMimeTypes: string;
  uploadMaxFileSizeMb: string;
};

export type PreviewScope = "section" | "full";
