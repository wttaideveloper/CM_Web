import type { ReactNode } from "react";
import type { DocumentKind } from "@ihp/physician-onboarding/types";

/** Renders a document input with its upload state and current document metadata. */
export type IndividualProviderUploadControl = (
  id: string,
  label: string,
  kind: DocumentKind,
  documentId?: string | null,
  required?: boolean,
) => ReactNode;
