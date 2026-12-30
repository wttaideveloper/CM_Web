import type { ReactNode } from "react";
import type { DocumentKind } from "@ihp/physician-onboarding/types";
import type {
  FormConfigurationField,
  FormConfigurationVersion,
  CustomValue,
} from "@ihp/physician-onboarding/types";

/** Renders a document input with its upload state and current document metadata. */
export type IndividualProviderUploadControl = (
  id: string,
  label: string,
  kind: DocumentKind,
  documentId?: string | null,
  required?: boolean,
) => ReactNode;

export type CustomFieldUpload = (
  field: FormConfigurationField,
  files: File[],
) => void;

export interface DynamicCustomFieldsProps {
  configuration: FormConfigurationVersion | null;
  customValues: Record<string, CustomValue["value"]>;
  locked: boolean;
  uploadingFieldId: string | null;
  onChange: (stableKey: string, value: CustomValue["value"]) => void;
  onUpload: CustomFieldUpload;
}
