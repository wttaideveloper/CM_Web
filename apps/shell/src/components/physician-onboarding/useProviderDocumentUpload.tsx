"use client";

import type { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { applicantPhysicianService } from "@ihp/physician-onboarding/service";
import { validateProviderDocumentFile } from "@ihp/physician-onboarding/form";
import type {
  DocumentKind,
  DocumentMeta,
  PhysicianApplicationDraftInput,
} from "@ihp/physician-onboarding/types";
import type { IndividualProviderUploadControl } from "./IndividualProviderFields.types";

interface ProviderDocumentUploadOptions {
  disabled: boolean;
  setForm: Dispatch<SetStateAction<PhysicianApplicationDraftInput>>;
  applicationId: string | null;
  initialDocuments: DocumentMeta[];
  onClearError: () => void;
  onError: (caught: unknown) => void;
}

/** Manages private document uploads and their application field references. */
export function useProviderDocumentUpload({
  disabled,
  setForm,
  applicationId,
  initialDocuments,
  onClearError,
  onError,
}: ProviderDocumentUploadOptions) {
  const { t } = useTranslation("physicianOnboarding");
  const [documentState, setDocumentState] = useState<{
    applicationId: string | null;
    documents: DocumentMeta[];
  }>({ applicationId, documents: initialDocuments });
  const documents =
    applicationId !== documentState.applicationId
      ? initialDocuments
      : documentState.documents;
  const setDocuments: Dispatch<SetStateAction<DocumentMeta[]>> = (next) => {
    setDocumentState((current) => {
      const currentDocuments =
        applicationId !== current.applicationId
          ? initialDocuments
          : current.documents;
      return {
        applicationId,
        documents:
          typeof next === "function" ? next(currentDocuments) : next,
      };
    });
  };
  const [uploadingKind, setUploadingKind] = useState<DocumentKind | null>(null);
  const [uploadValidationError, setUploadValidationError] = useState<{
    kind: DocumentKind;
    message: string;
  } | null>(null);
  const uploadMutation = useMutation({
    mutationFn: ({ file, kind }: { file: File; kind: DocumentKind }) =>
      applicantPhysicianService.uploadDocument(file, kind),
    onMutate: ({ kind }) => {
      setUploadingKind(kind);
      onClearError();
    },
    onSuccess: (document, { kind }) => {
      const documentFields: Record<
        DocumentKind,
        keyof PhysicianApplicationDraftInput
      > = {
        license: "license_document_id",
        identity: "identity_document_id",
        personal_id: "personal_id_document_id",
        certificate: "certificate_document_id",
      };
      setDocuments((current) => [
        ...current.filter((item) => item.id !== document.id),
        document,
      ]);
      setForm((current) => ({
        ...current,
        [documentFields[kind]]: document.id,
      }));
    },
    onError,
    onSettled: () => setUploadingKind(null),
  });

  const uploadControl: IndividualProviderUploadControl = (
    id,
    label,
    kind,
    documentId,
    required = false,
  ) => {
    const uploadedDocument = documents.find(
      (document) => document.id === documentId,
    );

    return (
      <div>
        <label
          className="mb-1 block text-xs font-medium text-[#52736a]"
          htmlFor={id}
        >
          {label}
          {required ? ` (${t("common.required")})` : ""}
        </label>
        <input
          id={id}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          required={required && !documentId}
          disabled={disabled || uploadMutation.isPending}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file && !uploadMutation.isPending) {
              const preflightError = validateProviderDocumentFile(file);
              if (preflightError) {
                setUploadValidationError({
                  kind,
                  message:
                    preflightError === "size"
                      ? t("applicant.documentTooLarge")
                      : t("applicant.documentTypeInvalid"),
                });
                onClearError();
                return;
              }
              setUploadValidationError(null);
              uploadMutation.mutate({ file, kind });
            }
          }}
          className="w-full text-sm"
        />
        <p className="mt-1 text-xs text-[#52736a]">
          {uploadingKind === kind
            ? t("applicant.uploading")
            : uploadedDocument
              ? t("applicant.uploadedFile", { name: uploadedDocument.name })
              : t("applicant.uploadHint")}
        </p>
        {uploadValidationError?.kind === kind ? (
          <p role="alert" className="mt-1 text-xs font-semibold text-red-700">
            {uploadValidationError.message}
          </p>
        ) : null}
      </div>
    );
  };

  return {
    documents,
    uploadingKind,
    uploadControl,
  };
}
