import type { CoreFieldMetadata, FieldType, FieldValidation } from "../types/onboarding-form.types";

export interface StandardIndividualFieldSeed {
  sectionKey: "practice_profession" | "professional_profile" | "credentials_licensing" | "personal_identification";
  sectionTitle: string;
  defaultSeeded: boolean;
  core_key: string;
  label: string;
  field_type: FieldType;
  placeholder: string;
  help_text: string;
  required: boolean;
  validation?: FieldValidation;
}

const DEFAULT_DOCUMENT_UPLOAD_SETTINGS = {
  allowed_mime_types: ["application/pdf", "image/jpeg", "image/png"],
  allowed_extensions: [".pdf", ".jpg", ".jpeg", ".png"],
  max_file_size_mb: 10,
  max_files: 1,
};

/**
 * Canonical Individual Onboarding core fields.
 * Fields with `defaultSeeded: true` match the default `/onboarding/individual` form sections;
 * the remaining credential/ID core fields stay available in the `ADD FIELD -> Core` picker.
 */
export const STANDARD_INDIVIDUAL_FIELDS: readonly StandardIndividualFieldSeed[] = [
  // Default Section 1: Practice & Profession
  {
    sectionKey: "practice_profession",
    sectionTitle: "Practice & Profession",
    defaultSeeded: true,
    core_key: "profession",
    label: "Profession",
    field_type: "dropdown",
    placeholder: "Choose your profession",
    help_text: "Determines whether you submit a medical licence or wellness certification.",
    required: true,
  },
  {
    sectionKey: "practice_profession",
    sectionTitle: "Practice & Profession",
    defaultSeeded: true,
    core_key: "country",
    label: "Country",
    field_type: "dropdown",
    placeholder: "Choose your practice country",
    help_text: "Loads the local licensing authority and personal ID rules for your region.",
    required: true,
  },

  // Default Section 2: Professional profile
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: true,
    core_key: "full_name",
    label: "Full name",
    field_type: "text",
    placeholder: "Enter your full legal name",
    help_text: "Used on your provider profile and verification records.",
    required: true,
  },
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: true,
    core_key: "email",
    label: "Business email",
    field_type: "text",
    placeholder: "name@example.com",
    help_text: "Used for onboarding updates and Enterprise Admin portal access.",
    required: true,
  },
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: true,
    core_key: "phone",
    label: "Phone",
    field_type: "text",
    placeholder: "e.g. +91 98765 43210",
    help_text: "Allows our verification team to reach you if details need clarification.",
    required: true,
  },
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: true,
    core_key: "specialty",
    label: "Specialty",
    field_type: "text",
    placeholder: "e.g. Internal Medicine",
    help_text: "Displayed to patients and used to categorize your services.",
    required: true,
  },
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: true,
    core_key: "qualification",
    label: "Qualification",
    field_type: "text",
    placeholder: "e.g. MBBS, MD",
    help_text: "Your primary medical degree, diploma, or professional credential.",
    required: true,
  },
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: true,
    core_key: "linkedin_url",
    label: "LinkedIn URL",
    field_type: "url",
    placeholder: "https://www.linkedin.com/in/your-profile",
    help_text: "Optional public profile link to help reviewers confirm your background.",
    required: false,
  },
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: true,
    core_key: "years_experience",
    label: "Years of experience",
    field_type: "number",
    placeholder: "e.g. 8",
    help_text: "Total years of active practice in your profession.",
    required: true,
    validation: { min: 0, max: 80 },
  },
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: true,
    core_key: "bio",
    label: "Professional bio",
    field_type: "textarea",
    placeholder: "Summarize your clinical background, focus areas, and practice experience",
    help_text: "Helps reviewers understand your practice and appears on your profile.",
    required: true,
    validation: { max_length: 4000 },
  },

  // Additional Core Fields (available in ADD FIELD -> Core)
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: false,
    core_key: "domain",
    label: "Domain",
    field_type: "text",
    placeholder: "e.g., Healthcare, Fitness & Wellness",
    help_text: "Maps your practice to the platform care domain.",
    required: false,
  },
  {
    sectionKey: "professional_profile",
    sectionTitle: "Professional profile",
    defaultSeeded: false,
    core_key: "pillar",
    label: "Pillar",
    field_type: "text",
    placeholder: "e.g., Preventive Care, Nutrition",
    help_text: "Associates your services with a clinical or wellness pillar.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "registration_authority",
    label: "Licensing / Issuing Authority",
    field_type: "text",
    placeholder: "e.g., State Medical Council, GMC, ABIM",
    help_text: "Regulatory body that issued your medical or practice licence.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "license_number",
    label: "Licence / Registration Number",
    field_type: "text",
    placeholder: "Enter your official registration number",
    help_text: "Checked for uniqueness across registered providers.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "registration_issued_on",
    label: "Licence Issued Date",
    field_type: "date",
    placeholder: "YYYY-MM-DD",
    help_text: "Date your licence was issued.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "registration_expires_on",
    label: "Licence Expiry Date",
    field_type: "date",
    placeholder: "YYYY-MM-DD",
    help_text: "Must be later than the issued date and not expired.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "license_document",
    label: "Licence Document",
    field_type: "file",
    placeholder: "Upload PDF, JPG, or PNG (max 10 MB)",
    help_text: "Stored privately and viewed by reviewers via short-lived signed links.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "certification_name",
    label: "Certification Name",
    field_type: "text",
    placeholder: "e.g., Certified Nutrition Specialist",
    help_text: "Required for wellness/coaching professions without a medical licence.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "issuing_organization",
    label: "Certifying Organization",
    field_type: "text",
    placeholder: "e.g., NASM, ICF, Precision Nutrition",
    help_text: "Organization that issued your certification.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "certification_issued_on",
    label: "Certification Issued Date",
    field_type: "date",
    placeholder: "YYYY-MM-DD",
    help_text: "Date your certification was issued.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "certification_expires_on",
    label: "Certification Expiry Date",
    field_type: "date",
    placeholder: "YYYY-MM-DD",
    help_text: "Optional expiry date if your certification renews periodically.",
    required: false,
  },
  {
    sectionKey: "credentials_licensing",
    sectionTitle: "Credentials & Licensing",
    defaultSeeded: false,
    core_key: "certificate_document",
    label: "Certificate Document",
    field_type: "file",
    placeholder: "Upload PDF, JPG, or PNG (max 10 MB)",
    help_text: "Supporting certificate file for Track B professions.",
    required: false,
  },
  {
    sectionKey: "personal_identification",
    sectionTitle: "Personal Identification & Documents",
    defaultSeeded: false,
    core_key: "personal_id_type",
    label: "Personal ID Type",
    field_type: "dropdown",
    placeholder: "Select a country-supported ID type",
    help_text: "Options are loaded based on the applicant's selected country.",
    required: false,
  },
  {
    sectionKey: "personal_identification",
    sectionTitle: "Personal Identification & Documents",
    defaultSeeded: false,
    core_key: "personal_id_number",
    label: "Personal ID Number",
    field_type: "text",
    placeholder: "Enter your national or government ID number",
    help_text: "Encrypted at rest and masked in standard API responses.",
    required: false,
  },
  {
    sectionKey: "personal_identification",
    sectionTitle: "Personal Identification & Documents",
    defaultSeeded: false,
    core_key: "personal_id_expires_on",
    label: "Personal ID Expiry Date",
    field_type: "date",
    placeholder: "YYYY-MM-DD",
    help_text: "Required if the selected ID type has an expiration date.",
    required: false,
  },
  {
    sectionKey: "personal_identification",
    sectionTitle: "Personal Identification & Documents",
    defaultSeeded: false,
    core_key: "personal_id_document",
    label: "Personal ID Document",
    field_type: "file",
    placeholder: "Upload PDF, JPG, or PNG (max 10 MB)",
    help_text: "Front/clear scan of the selected Personal ID document.",
    required: false,
  },
  {
    sectionKey: "personal_identification",
    sectionTitle: "Personal Identification & Documents",
    defaultSeeded: false,
    core_key: "identity_document",
    label: "Identity Verification Document",
    field_type: "file",
    placeholder: "Upload PDF, JPG, or PNG (max 10 MB)",
    help_text: "Collected when country-specific Personal ID does not already require a document.",
    required: false,
  },
];

/** Core field metadata fallback list derived from `STANDARD_INDIVIDUAL_FIELDS`. */
export const STANDARD_INDIVIDUAL_CORE_FIELD_METADATA: CoreFieldMetadata[] =
  STANDARD_INDIVIDUAL_FIELDS.map((field) => ({
    core_key: field.core_key,
    label: field.label,
    renderer: field.field_type,
    required: field.required,
  }));

/**
 * Merges backend-supplied core fields with `STANDARD_INDIVIDUAL_CORE_FIELD_METADATA`
 * so all 27 canonical core fields remain selectable even if the backend omits them.
 */
export function mergeCoreFieldMetadata(remoteFields: CoreFieldMetadata[]): CoreFieldMetadata[] {
  const byKey = new Map<string, CoreFieldMetadata>();
  for (const item of STANDARD_INDIVIDUAL_CORE_FIELD_METADATA) {
    byKey.set(item.core_key, item);
  }
  for (const item of remoteFields) {
    if (item.core_key) {
      byKey.set(item.core_key, { ...byKey.get(item.core_key), ...item });
    }
  }
  return Array.from(byKey.values());
}

/** Builds the default 2 editable Individual Onboarding sections matching `/onboarding/individual`. */
export function createStandardIndividualSections(createId: () => string) {
  const grouped = new Map<string, { title: string; fields: StandardIndividualFieldSeed[] }>();
  for (const field of STANDARD_INDIVIDUAL_FIELDS) {
    if (!field.defaultSeeded) continue;
    const existing = grouped.get(field.sectionKey);
    if (existing) {
      existing.fields.push(field);
    } else {
      grouped.set(field.sectionKey, { title: field.sectionTitle, fields: [field] });
    }
  }

  return Array.from(grouped.entries()).map(([sectionKey, group], sectionIndex) => ({
    id: createId(),
    stable_key: sectionKey,
    title: group.title,
    order: sectionIndex + 1,
    fields: group.fields.map((field, fieldIndex) => ({
      id: createId(),
      order: fieldIndex + 1,
      label: field.label,
      field_key: field.core_key,
      field_type: field.field_type,
      placeholder: field.placeholder,
      help_text: field.help_text,
      required: field.required,
      locked: false,
      visible: true,
      options: [],
      optionItems: [],
      source: "core" as const,
      core_key: field.core_key,
      stable_key: field.core_key,
      validation: field.validation,
      composite_config:
        field.field_type === "file"
          ? { frontend_settings: { upload: { ...DEFAULT_DOCUMENT_UPLOAD_SETTINGS } } }
          : undefined,
    })),
  }));
}
