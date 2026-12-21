"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DateCell, ShortId } from "@ihp/ui";
import {
  physicianQueryKeys,
  platformAdminPhysicianService,
} from "@ihp/physician-onboarding/service";
import type {
  DocumentAccessLogEntry,
  DocumentMeta,
} from "@ihp/physician-onboarding/types";
import { documentContentUrl, fetchDocumentPreview } from "./document-preview";

/** Displays applicant documents and their recorded access history to reviewers. */
export function PhysicianDocumentsPanel({
  documents,
}: {
  documents: DocumentMeta[];
}) {
  const { t } = useTranslation("physicianOnboarding");
  const [preview, setPreview] = useState<{
    document: DocumentMeta;
    name: string;
    type: string;
  } | null>(null);
  const previewQuery = useQuery({
    queryKey: ["physician-document-preview", preview?.document.id ?? null],
    queryFn: () => {
      if (!preview) throw new Error("No document selected for preview.");
      return fetchDocumentPreview(preview.document);
    },
    enabled: Boolean(preview),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  const openDocument = (document: DocumentMeta) => {
    setPreview({
      document,
      name: document.name,
      type: document.content_type,
    });
  };
  const closePreview = () => {
    setPreview(null);
  };

  return (
    <section className="space-y-3 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="font-semibold">{t("review.documentsTitle")}</h2>
      {documents.length === 0 ? (
        <p className="text-sm text-[#52736a]">{t("review.noDocuments")}</p>
      ) : (
        documents.map((document) => (
          <DocumentRow
            key={document.id}
            document={document}
            onView={() => openDocument(document)}
          />
        ))
      )}
      {preview && (
        <div className="space-y-2 rounded-xl border bg-[#f8fbf9] p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">
              {t("review.previewTitle")}: {preview.name}
            </span>
            <button
              type="button"
              onClick={closePreview}
              className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
            >
              {t("common.close")}
            </button>
          </div>
          {previewQuery.isLoading ? (
            <p role="status" className="text-sm text-[#52736a]">
              {t("common.loading")}
            </p>
          ) : null}
          {previewQuery.isError ? (
            <div
              role="alert"
              className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              <p>{t("review.previewFailed")}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void previewQuery.refetch()}
                  className="rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  {t("common.retry")}
                </button>
                <a
                  href={documentContentUrl(preview.document.id, true)}
                  className="rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  {t("common.download")}
                </a>
              </div>
            </div>
          ) : null}
          {previewQuery.data ? (
            <DocumentPreviewContent
              key={`${preview.document.id}-${previewQuery.dataUpdatedAt}`}
              document={preview.document}
              blob={previewQuery.data}
              onRetry={() => void previewQuery.refetch()}
            />
          ) : null}
        </div>
      )}
    </section>
  );
}

function DocumentPreviewContent({
  document,
  blob,
  onRetry,
}: {
  document: DocumentMeta;
  blob: Blob;
  onRetry: () => void;
}) {
  const { t } = useTranslation("physicianOnboarding");
  const [objectUrl] = useState(() => URL.createObjectURL(blob));
  const [failed, setFailed] = useState(false);

  useEffect(() => () => URL.revokeObjectURL(objectUrl), [objectUrl]);

  if (failed) {
    return (
      <div
        role="alert"
        className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
      >
        <p>{t("review.previewFailed")}</p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }

  return document.content_type.startsWith("image/") ? (
    <Image
      src={objectUrl}
      alt={document.name}
      width={800}
      height={600}
      unoptimized
      onError={() => setFailed(true)}
      className="max-h-96 max-w-full rounded-lg border object-contain"
    />
  ) : (
    <iframe
      title={document.name}
      src={objectUrl}
      className="h-96 w-full rounded-lg border bg-white"
    />
  );
}

function DocumentRow({
  document,
  onView,
}: {
  document: DocumentMeta;
  onView: () => void;
}) {
  const { t } = useTranslation("physicianOnboarding");
  const [showAccessLog, setShowAccessLog] = useState(false);
  const accessLogId = `document-access-log-${document.id}`;

  return (
    <div className="space-y-2 rounded-xl border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-semibold uppercase">{document.kind}</span>
          <span className="ml-2 text-[#52736a]">{document.name}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onView}
            className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
          >
            {t("common.view")}
          </button>
          <a
            href={documentContentUrl(document.id, true)}
            className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
          >
            {t("common.download")}
          </a>
          <button
            type="button"
            aria-expanded={showAccessLog}
            aria-controls={accessLogId}
            onClick={() => setShowAccessLog((isOpen) => !isOpen)}
            className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
          >
            {t("review.accessLog")}
          </button>
        </div>
      </div>
      <p className="text-xs text-[#52736a]">{t("review.help.documents")}</p>
      {showAccessLog && (
        <DocumentAccessLog documentId={document.id} panelId={accessLogId} />
      )}
    </div>
  );
}

function DocumentAccessLog({
  documentId,
  panelId,
}: {
  documentId: string;
  panelId: string;
}) {
  const { t } = useTranslation("physicianOnboarding");
  const query = useQuery({
    queryKey: physicianQueryKeys.documentAccessLog(documentId),
    queryFn: () =>
      platformAdminPhysicianService.getDocumentAccessLog(documentId),
    staleTime: 30_000,
    retry: 1,
  });

  if (query.isLoading) {
    return (
      <p id={panelId} role="status" className="border-t pt-2 text-xs text-[#52736a]">
        {t("common.loading")}
      </p>
    );
  }
  if (query.isError) {
    return (
      <div
        id={panelId}
        role="alert"
        className="border-t pt-2 text-xs text-red-600"
      >
        {t("errors.generic")}{" "}
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }
  if (!query.data?.length) {
    return (
      <p id={panelId} className="border-t pt-2 text-xs text-[#52736a]">
        {t("review.accessLogEmpty")}
      </p>
    );
  }

  return (
    <ul
      id={panelId}
      className="space-y-1.5 border-t pt-2 text-xs text-[#52736a]"
    >
      {query.data.map((entry, index) => (
        <AccessLogEntry
          key={`${entry.created_at}-${entry.actor_id}-${index}`}
          entry={entry}
        />
      ))}
    </ul>
  );
}

function AccessLogEntry({ entry }: { entry: DocumentAccessLogEntry }) {
  return (
    <li className="flex flex-wrap items-center gap-x-2">
      <DateCell value={entry.created_at} />
      <span className="font-medium text-[#06201c]">{entry.actor_role}</span>
      <ShortId value={entry.actor_id} />
      <span>{entry.action}</span>
      {entry.ip_address && <span className="font-mono">{entry.ip_address}</span>}
    </li>
  );
}
