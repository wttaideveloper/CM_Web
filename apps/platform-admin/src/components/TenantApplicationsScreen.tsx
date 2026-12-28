"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, DateCell, ShortId, StatusPill } from "@ihp/ui";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";

type Document = {
  id: string;
  documentType: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
  downloadUrl: string;
};

type Application = {
  id: string;
  ownerFullName: string;
  ownerEmail: string;
  ownerPhone: string;
  name: string;
  tenantName: string;
  slug: string;
  module: string;
  plan: string;
  status: string;
  industryType: string;
  companySize: string;
  country: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  tenantId: string | null;
  documents: Document[];
};

const STATUSES = [
  "under_review",
  "approved",
  "rejected",
  "documents_pending",
] as const;

async function jsonRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.detail ?? "Unable to load tenant application.");
  }
  return body as T;
}

function statusToPillTone(status: string): string {
  switch (status) {
    case "approved":
      return "approved";
    case "rejected":
      return "rejected";
    case "under_review":
      return "review";
    case "documents_pending":
    default:
      return "pending";
  }
}

function safeDocumentHref(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

/** Super Admin review queue and decision screen for Enterprise tenant applications. */
export default function TenantApplicationsScreen() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<string>("under_review");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [pendingAction, setPendingAction] = useState<"approve" | "reject" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["platform", "tenant-applications", "list", status],
    queryFn: () =>
      jsonRequest<{ data?: Application[] }>(
        `/api/platform-super-admin/tenant-applications?status=${encodeURIComponent(status)}`,
      ),
    staleTime: 15_000,
    retry: 1,
  });

  const sessionQuery = useQuery({
    queryKey: ["platform", "super-admin-session"],
    queryFn: () =>
      jsonRequest<{ user?: { id?: string } }>("/api/platform-super-admin/session"),
    staleTime: 60_000,
    retry: 1,
  });

  const detailQuery = useQuery({
    queryKey: ["platform", "tenant-applications", "detail", selectedId],
    queryFn: () =>
      jsonRequest<{ data: Application }>(
        `/api/platform-super-admin/tenant-applications/${encodeURIComponent(selectedId!)}`,
      ),
    enabled: Boolean(selectedId),
    staleTime: 15_000,
    retry: 1,
  });

  const items = listQuery.data?.data ?? [];
  const selected = detailQuery.data?.data ?? null;
  const actor = sessionQuery.data?.user?.id ?? null;
  const currentNotes = selected
    ? notesById[selected.id] ?? selected.reviewNotes ?? ""
    : "";

  const decisionMutation = useMutation({
    mutationFn: async ({
      application,
      action,
      reviewNotes,
    }: {
      application: Application;
      action: "approve" | "reject";
      reviewNotes: string;
    }) => {
      if (!actor) throw new Error("Super Admin session is unavailable.");
      return jsonRequest<{ data?: Application & { application?: Application } }>(
        `/api/platform-super-admin/tenant-applications/${encodeURIComponent(application.id)}/${action}`,
        {
          method: "POST",
          body: JSON.stringify(
            action === "approve"
              ? { actorUserId: actor, ...(reviewNotes ? { reviewNotes } : {}) }
              : { actorUserId: actor, reviewNotes },
          ),
        },
      );
    },
    onSuccess: async (body, { application }) => {
      const updated = body.data?.application ?? body.data;
      if (updated && "id" in updated) {
        queryClient.setQueryData(
          ["platform", "tenant-applications", "detail", application.id],
          { data: updated },
        );
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["platform", "tenant-applications", "list"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["platform", "tenant-applications", "under-review-count"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["platform", "tenant-applications", "detail", application.id],
        }),
      ]);
      setPendingAction(null);
      setActionError(null);
    },
    onError: (reason) => {
      setActionError(
        reason instanceof Error ? reason.message : "Unable to update application.",
      );
    },
  });

  const statusOptions: SearchableSelectOption[] = STATUSES.map((item) => ({
    value: item,
    label: t(`tenantApplications.statuses.${item}`),
    keywords: [item],
  }));

  const requestDecision = (action: "approve" | "reject") => {
    if (!selected || decisionMutation.isPending) return;
    if (action === "reject" && !currentNotes.trim()) {
      setActionError(t("tenantApplications.reasonRequired"));
      return;
    }
    setActionError(null);
    setPendingAction(action);
  };

  const queryError =
    listQuery.error instanceof Error
      ? listQuery.error.message
      : detailQuery.error instanceof Error
        ? detailQuery.error.message
        : null;
  const visibleError = actionError ?? queryError;

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#52736a]">
            {t("tenantApplications.eyebrow")}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#06201c]">
            {t("tenantApplications.title")}
          </h1>
          <p className="mt-1 text-sm text-[#52736a]">
            {t("tenantApplications.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-start gap-3">
          <div className="w-64 space-y-1">
            <label htmlFor="tenant-status-filter" className="block text-xs font-medium text-[#52736a]">
              {t("tenantApplications.filterStatusLabel")}
            </label>
            <SearchableSelectField
              id="tenant-status-filter"
              ariaLabel={t("tenantApplications.filterStatusLabel")}
              value={status}
              options={statusOptions}
              placeholder={t("tenantApplications.filterStatusPlaceholder")}
              descriptionId="tenant-status-filter-help"
              onChange={(nextStatus) => {
                if (nextStatus) {
                  setStatus(nextStatus);
                  setSelectedId(null);
                  setActionError(null);
                }
              }}
            />
            <p id="tenant-status-filter-help" className="text-xs text-[#52736a]">
              {t("tenantApplications.filterStatusHelp")}
            </p>
          </div>

          <div className="space-y-1 pt-5">
            <button
              type="button"
              disabled={listQuery.isFetching}
              onClick={() => void listQuery.refetch()}
              className="rounded-xl border border-[#d8e4df] bg-white px-4 py-2 text-sm font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
            >
              {listQuery.isFetching
                ? t("tenantApplications.refreshing")
                : t("tenantApplications.refresh")}
            </button>
            <p className="text-xs text-[#52736a]">
              {t("tenantApplications.refreshHelp")}
            </p>
          </div>
        </div>
      </div>

      {visibleError ? (
        <p
          role="alert"
          className="rounded-2xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#b42318]"
        >
          {visibleError}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="space-y-3">
          {listQuery.isLoading ? (
            <div className="h-48 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f0f5f2]" />
          ) : items.length ? (
            items.map((item) => {
              const isSelected = selectedId === item.id;
              return (
                <article
                  key={item.id}
                  className={`rounded-2xl border p-5 shadow-sm transition ${
                    isSelected
                      ? "border-[#1f6a58] bg-[#f4faf7]"
                      : "border-[#e1ebe6] bg-white hover:border-[#9cc9b6]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setActionError(null);
                    }}
                    className="block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1f6a58]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#06201c]">
                        {item.tenantName || item.name}
                      </span>
                      <StatusPill
                        status={statusToPillTone(item.status)}
                        label={t(`tenantApplications.statuses.${item.status}`, {
                          defaultValue: item.status.replace(/_/g, " "),
                        })}
                      />
                    </div>
                    <p className="mt-1 text-sm text-[#35544b]">
                      {item.ownerFullName} · {item.ownerEmail}
                    </p>
                  </button>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#52736a]">
                    <ShortId value={item.id} />
                    <span>
                      {t("tenantApplications.submitted")}:{" "}
                      <DateCell value={item.submittedAt ?? undefined} />
                    </span>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="rounded-2xl border border-dashed border-[#d8e4df] bg-white p-8 text-center text-sm text-[#52736a] shadow-sm">
              {t("tenantApplications.empty")}
            </div>
          )}
        </section>

        {selectedId && detailQuery.isLoading ? (
          <div className="h-72 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f0f5f2]" />
        ) : selected ? (
          <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-[#06201c]">
                  {selected.tenantName || selected.name}
                </h2>
                <div className="mt-1">
                  <ShortId value={selected.id} />
                </div>
              </div>
              <StatusPill
                status={statusToPillTone(selected.status)}
                label={t(`tenantApplications.statuses.${selected.status}`, {
                  defaultValue: selected.status.replace(/_/g, " "),
                })}
              />
            </div>

            <dl className="mt-4 space-y-2 text-sm text-[#35544b]">
              <div>
                <dt className="inline font-semibold text-[#06201c]">
                  {t("tenantApplications.owner")}:{" "}
                </dt>
                <dd className="inline">
                  {selected.ownerFullName} · {selected.ownerEmail} · {selected.ownerPhone}
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[#06201c]">
                  {t("tenantApplications.organization")}:{" "}
                </dt>
                <dd className="inline">
                  {selected.slug} · {selected.industryType} · {selected.companySize} · {selected.country}
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[#06201c]">
                  {t("tenantApplications.modulePlan")}:{" "}
                </dt>
                <dd className="inline">
                  {selected.module} / {selected.plan}
                </dd>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  <strong className="text-[#06201c]">
                    {t("tenantApplications.submitted")}:
                  </strong>{" "}
                  <DateCell value={selected.submittedAt ?? undefined} />
                </span>
                <span>
                  <strong className="text-[#06201c]">
                    {t("tenantApplications.reviewed")}:
                  </strong>{" "}
                  <DateCell value={selected.reviewedAt ?? undefined} />
                </span>
              </div>
              {selected.tenantId ? (
                <div>
                  <dt className="inline font-semibold text-[#06201c]">
                    {t("tenantApplications.tenantId")}:{" "}
                  </dt>
                  <dd className="inline">
                    <ShortId value={selected.tenantId} />
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-5 space-y-2 border-t border-[#e5ece8] pt-4">
              <h3 className="text-sm font-bold text-[#06201c]">
                {t("tenantApplications.documents")}
              </h3>
              {selected.documents.length === 0 ? (
                <p className="text-xs text-[#52736a]">
                  {t("tenantApplications.noDocuments")}
                </p>
              ) : (
                <div className="space-y-2">
                  {selected.documents.map((document) => {
                    const href = safeDocumentHref(document.downloadUrl);
                    return href ? (
                      <a
                        key={document.id}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-xl border border-[#d8e4df] bg-[#f4faf7] p-3 text-sm font-semibold text-[#1f6a58] underline transition hover:border-[#9cc9b6]"
                      >
                        {document.documentType} · {document.fileName}
                      </a>
                    ) : null;
                  })}
                  <p className="text-xs text-[#52736a]">
                    {t("tenantApplications.documentsHelp")}
                  </p>
                </div>
              )}
            </div>

            {selected.status === "under_review" ? (
              <div className="mt-5 space-y-4 border-t border-[#e5ece8] pt-5">
                <label className="block text-sm font-semibold text-[#06201c]">
                  {t("tenantApplications.reviewNotes")}
                  <textarea
                    value={currentNotes}
                    placeholder={t("tenantApplications.reviewNotesPlaceholder")}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setNotesById((current) => ({
                        ...current,
                        [selected.id]: nextValue,
                      }));
                      setActionError(null);
                    }}
                    rows={4}
                    className="mt-1 w-full rounded-xl border border-[#d8e4df] p-3 text-sm font-normal text-[#06201c]"
                  />
                  <span className="mt-1 block text-xs font-normal text-[#52736a]">
                    {t("tenantApplications.reviewNotesHelp")}
                  </span>
                </label>

                <div className="flex flex-wrap items-start gap-4">
                  <div className="space-y-1">
                    <button
                      type="button"
                      disabled={decisionMutation.isPending || !actor}
                      onClick={() => requestDecision("approve")}
                      className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
                    >
                      {decisionMutation.isPending
                        ? t("tenantApplications.saving")
                        : t("tenantApplications.approve")}
                    </button>
                    <p className="max-w-xs text-xs text-[#52736a]">
                      {t("tenantApplications.approveHelp")}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <button
                      type="button"
                      disabled={
                        decisionMutation.isPending ||
                        !actor ||
                        !currentNotes.trim()
                      }
                      onClick={() => requestDecision("reject")}
                      className="rounded-xl border border-[#b42318] bg-white px-4 py-2 text-sm font-semibold text-[#b42318] transition hover:bg-[#fff1f0] disabled:opacity-50"
                    >
                      {t("tenantApplications.reject")}
                    </button>
                    <p className="max-w-xs text-xs text-[#52736a]">
                      {t("tenantApplications.rejectHelp")}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        ) : (
          <section className="rounded-2xl border border-dashed border-[#d8e4df] bg-white p-8 text-center text-sm text-[#52736a] shadow-sm">
            {t("tenantApplications.selectPrompt")}
          </section>
        )}
      </div>

      <ConfirmationDialog
        open={Boolean(pendingAction && selected)}
        title={
          pendingAction === "reject"
            ? t("tenantApplications.confirmRejectTitle")
            : t("tenantApplications.confirmApproveTitle")
        }
        description={
          pendingAction === "reject"
            ? t("tenantApplications.confirmRejectDesc", {
                name: selected?.tenantName || selected?.name || "",
              })
            : t("tenantApplications.confirmApproveDesc", {
                name: selected?.tenantName || selected?.name || "",
              })
        }
        confirmLabel={
          pendingAction === "reject"
            ? t("tenantApplications.confirmRejectLabel")
            : t("tenantApplications.confirmApproveLabel")
        }
        cancelLabel={t("tenantApplications.cancel")}
        destructive={pendingAction === "reject"}
        pending={decisionMutation.isPending}
        error={actionError}
        onCancel={() => {
          setPendingAction(null);
          setActionError(null);
        }}
        onConfirm={() => {
          if (selected && pendingAction) {
            decisionMutation.mutate({
              application: selected,
              action: pendingAction,
              reviewNotes: currentNotes.trim(),
            });
          }
        }}
      />
    </main>
  );
}
