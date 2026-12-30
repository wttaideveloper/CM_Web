"use client";

import type { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { applicantPhysicianService } from "@ihp/physician-onboarding/service";
import { validateProviderDocumentFile } from "@ihp/physician-onboarding/form";
import type {
  CustomValue,
  BuiltInDocumentKind,
  DocumentKind,
  DocumentMeta,
  FormConfigurationField,
  PhysicianApplicationDraftInput,
} from "@ihp/physician-onboarding/types";
import type { IndividualProviderUploadControl } from "./IndividualProviderFields.types";

interface ProviderDocumentUploadOptions {
  disabled: boolean;
  setForm: Dispatch<SetStateAction<PhysicianApplicationDraftInput>>;
  applicationId: string | null;
  formConfigurationVersionId: string | null;
  existingCustomValueIds: Record<string, string[]>;
  initialDocuments: DocumentMeta[];
  onClearError: () => void;
  onError: (caught: unknown) => void;
}

export type CustomUploadValidationError =
  | "max_files"
  | "extension"
  | "mime"
  | "size";

export function validateCustomUploadSelection(
  field: FormConfigurationField,
  selectedFiles: File[],
  existingIds: string[],
): CustomUploadValidationError | null {
  const settings = field.composite_config?.frontend_settings?.upload;
  const defaultMax =
    field.renderer === "video"
      ? 3
      : field.renderer === "image" ||
          field.renderer === "media_upload" ||
          field.renderer === "file" ||
          field.renderer === "file_upload"
        ? 10
        : 1;
  const maxFiles =
    settings?.max_files ??
    settings?.max ??
    field.validation?.max ??
    defaultMax;
  if (existingIds.length + selectedFiles.length > maxFiles) return "max_files";

  const maxMb =
    settings?.max_file_size_mb ??
    (field.renderer === "video" ? 100 : 10);
  if (selectedFiles.some((file) => file.size > maxMb * 1024 * 1024)) {
    return "size";
  }

  const allowedExtensions = settings?.allowed_extensions;
  if (Array.isArray(allowedExtensions) && allowedExtensions.length > 0) {
    const normalized = allowedExtensions.map((extension) =>
      extension.trim().toLowerCase().replace(/^\./, ""),
    );
    if (
      selectedFiles.some((file) => {
        const name = file.name.toLowerCase();
        const dot = name.lastIndexOf(".");
        const extension = dot >= 0 ? name.slice(dot + 1) : "";
        return !normalized.includes(extension);
      })
    ) {
      return "extension";
    }
  }

  const allowedMimeTypes =
    settings?.allowed_mime_types ??
    (field.renderer === "image" || field.renderer === "media_upload"
      ? ["image/jpeg", "image/png", "image/webp", "image/gif"]
      : field.renderer === "video"
        ? ["video/mp4", "video/webm", "video/quicktime"]
        : field.renderer === "file" || field.renderer === "file_upload"
          ? [
              "application/pdf",
              "image/jpeg",
              "image/png",
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              "application/vnd.openxmlformats-officedocument.presentationml.presentation",
              "text/plain",
            ]
          : null);
  if (Array.isArray(allowedMimeTypes) && allowedMimeTypes.length > 0) {
    if (
      selectedFiles.some((file) => {
        const mime = file.type.trim().toLowerCase();
        return !mime || !allowedMimeTypes.some((allowed) => {
          const normalizedAllowed = allowed.toLowerCase();
          return normalizedAllowed.endsWith("/*")
            ? mime.startsWith(normalizedAllowed.slice(0, -1))
            : mime === normalizedAllowed;
        });
      })
    ) {
      return "mime";
    }
  }
  return null;
}

/** Manages private document uploads and their application field references. */
export function useProviderDocumentUpload({
  disabled,
  setForm,
  applicationId,
  formConfigurationVersionId,
  existingCustomValueIds,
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
  const [uploadingKind, setUploadingKind] = useState<BuiltInDocumentKind | null>(null);
  const [uploadValidationError, setUploadValidationError] = useState<{
    kind: DocumentKind | "custom";
    message: string;
  } | null>(null);
  const [customUploadingFieldId, setCustomUploadingFieldId] = useState<
    string | null
  >(null);
  const uploadMutation = useMutation({
    mutationFn: ({ file, kind }: { file: File; kind: BuiltInDocumentKind }) =>
      applicantPhysicianService.uploadDocument(file, kind),
    onMutate: ({ kind }) => {
      setUploadingKind(kind);
      onClearError();
    },
    onSuccess: (document, { kind }) => {
      const documentFields: Record<
        BuiltInDocumentKind,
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

  const customUploadMutation = useMutation({
    mutationFn: ({
      files,
      field,
      formConfigurationVersionId,
    }: {
      files: File[];
      field: FormConfigurationField;
      formConfigurationVersionId: string;
    }) =>
      Promise.all(
        files.map((file) =>
          applicantPhysicianService.uploadDocument(file, "custom", {
            formConfigurationVersionId,
            fieldId: field.id,
          }),
        ),
      ),
    onMutate: ({ field }) => {
      setCustomUploadingFieldId(field.id);
      onClearError();
    },
    onSuccess: (documents, { field }) => {
      setDocuments((current) => {
        const byId = new Map(current.map((item) => [item.id, item]));
        documents.forEach((document) => byId.set(document.id, document));
        return Array.from(byId.values());
      });
      setForm((current) => {
        const customValues = Array.isArray(current.custom_values)
          ? [...current.custom_values]
          : [];
        const existing = customValues.find(
          (item) => item.stable_key === field.stable_key,
        );
        const existingIds = Array.isArray(existing?.value)
          ? existing.value
          : [];
        const nextValue = [
          ...existingIds,
          ...documents.map((document) => document.id),
        ];
        const nextValues = customValues.filter(
          (item) => item.stable_key !== field.stable_key,
        );
        return {
          ...current,
          custom_values: [
            ...nextValues,
            {
              field_id: field.id,
              stable_key: field.stable_key,
              value: nextValue,
            },
          ] as CustomValue[],
        };
      });
    },
    onError,
    onSettled: () => setCustomUploadingFieldId(null),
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
              if (kind !== "custom") {
                uploadMutation.mutate({ file, kind });
              }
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

  const customUpload = (
    field: FormConfigurationField,
    files: File[],
  ) => {
    if (!formConfigurationVersionId || disabled || customUploadMutation.isPending) return;
    const existingIds =
      existingCustomValueIds[field.stable_key] ?? [];
    const validationError = validateCustomUploadSelection(
      field,
      files,
      existingIds,
    );
    if (validationError) {
      const settings = field.composite_config?.frontend_settings?.upload;
      const maxFiles =
        settings?.max_files ??
        settings?.max ??
        field.validation?.max ??
        (field.renderer === "video" ? 3 : 10);
      const maxMb =
        settings?.max_file_size_mb ??
        (field.renderer === "video" ? 100 : 10);
      setUploadValidationError({
        kind: "custom",
        message:
          validationError === "max_files"
            ? t("applicant.dynamicDocumentTooMany", { max: maxFiles })
            : validationError === "extension"
              ? t("applicant.dynamicDocumentExtensionInvalid")
              : validationError === "size"
                ? t("applicant.dynamicDocumentTooLarge", { max: maxMb })
                : t("applicant.dynamicDocumentTypeInvalid"),
      });
      onClearError();
      return;
    }
    setUploadValidationError(null);
    customUploadMutation.mutate({
      files,
      field,
      formConfigurationVersionId,
    });
  };

  return {
    documents,
    uploadingKind,
    uploadControl,
    customUploadingFieldId,
    customUploadMutation,
    customUpload,
  };
}
