"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { getPlatformEnterprises } from "@ihp/platform-enterprises";
import { formatTrainingDateTime, formatTrainingScheduleRange } from "@ihp/shared";

import TrainingApprovalReviewPanel from "./TrainingApprovalReview";
import { EnterpriseDisplayName } from "./EventOwnershipNames";
import { approveTrainingReview, getTrainingApprovalReview, rejectTrainingReview, requestTrainingChanges, type TrainingApprovalDecision } from "./training-approval.service";
import type { TrainingApprovalReview } from "./training-approval-review.types";
import {
  getTrainingApprovalListForStatuses,
  trainingApprovalListQueryKey,
  type TrainingApprovalListItem,
  type TrainingApprovalListFilterOptions,
} from "./training-approval-queries";
import {
  TRAINING_APPROVAL_BACKEND_STATUSES,
  TRAINING_APPROVAL_FILTER_STATUSES,
  TRAINING_DELIVERY_MODES,
  trainingApprovalFilterStatusLabel,
  type TrainingApprovalFilterStatus,
} from "./training-approval-filters";

type ApprovalMutationVariables = { trainingId: string; action: TrainingApprovalDecision; reason?: string };

/** Platform approval mutations go through the bearer-token BFF (Super Admin session),
 * not the cookie rewrite — the marketplace backend cannot validate the Keycloak session cookie. */
const trainingApprovalsBase = "/api/platform-super-admin/training-approvals";
const filterInputClass = "h-10 rounded-xl border border-[#d7e5df] bg-white px-3 text-sm font-semibold text-[#06201c] outline-none focus:border-[#1f6a58] focus:ring-2 focus:ring-[#1f6a58]/20";

function formatDate(value: string | null | undefined): string {
  return formatTrainingDateTime(value, "Not provided");
}

function deliveryModeLabel(value: string | null | undefined): string {
  const normalized = value?.trim().toLocaleLowerCase().replace(/[\s-]+/g, "_");
  return TRAINING_DELIVERY_MODES.find((mode) => mode.value === normalized)?.label
    ?? (value?.trim() ? value.replaceAll("_", " ") : "Not provided");
}

function statusTabId(status: TrainingApprovalFilterStatus): string {
  if (status === "pending_approval") return "training-pending-tab";
  if (status === "changes_requested") return "training-requested-changes-tab";
  if (status === "approved") return "training-approved-tab";
  return "training-rejected-tab";
}

/** Displays the Trainings approval workspace for the Platform Super Admin. */
export default function TrainingApprovalQueue() {
  const client = useQueryClient();
  const [status, setStatus] = useState<TrainingApprovalFilterStatus>("pending_approval");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [enterpriseId, setEnterpriseId] = useState("");
  const [deliveryMode, setDeliveryMode] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const reviewPanelRef = useRef<HTMLDivElement | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId) reviewPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(input.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [input]);

  useEffect(() => {
    setPage(1);
    setSelectedId(null);
  }, [status, search, enterpriseId, deliveryMode]);

  const enterprisesQuery = useQuery({
    queryKey: ["platform", "training-approval-enterprises"],
    queryFn: getPlatformEnterprises,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const filterOptions: TrainingApprovalListFilterOptions = { enterpriseId, deliveryMode };
  const active = useQuery({
    queryKey: trainingApprovalListQueryKey(status, page, search, filterOptions),
    queryFn: () => getTrainingApprovalListForStatuses(
      TRAINING_APPROVAL_BACKEND_STATUSES[status],
      page,
      search,
      filterOptions,
    ),
  });
  const list = active.data;
  const label = trainingApprovalFilterStatusLabel(status);

  const enterpriseOptions = useMemo(() => {
    const options = new Map<string, string>();
    for (const enterprise of enterprisesQuery.data ?? []) {
      options.set(enterprise.id, enterprise.business_legal_name || enterprise.business_short_name || enterprise.name || enterprise.id);
    }
    for (const item of list?.items ?? []) {
      if (item.enterprise_id && !options.has(item.enterprise_id)) {
        options.set(item.enterprise_id, item.enterprise_name || item.enterprise_id);
      }
    }
    return [...options.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [enterprisesQuery.data, list?.items]);

  const reviewQuery = useQuery({
    queryKey: ["platform", "training-approval-detail", selectedId],
    queryFn: () => getTrainingApprovalReview(selectedId ?? ""),
    enabled: Boolean(selectedId),
  });
  const approval = useMutation({
    onMutate: () => setSuccess(null),
    mutationFn: ({ trainingId, action, reason }: ApprovalMutationVariables) => {
      if (action === "approve") return approveTrainingReview(trainingId, trainingApprovalsBase);
      if (action === "request_changes") return requestTrainingChanges(trainingId, reason ?? "", trainingApprovalsBase);
      return rejectTrainingReview(trainingId, reason, trainingApprovalsBase);
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["platform", "training-approval-list"] }),
        client.invalidateQueries({ queryKey: ["platform", "training-approval-detail", variables.trainingId] }),
        client.invalidateQueries({ queryKey: ["trainings", "moderation-history", variables.trainingId] }),
      ]);
      setSelectedId(null);
      setSuccess(variables.action === "approve" ? "Training approved successfully." : variables.action === "request_changes" ? "Changes requested successfully." : "Training rejected successfully.");
    },
  });

  const switchStatus = (next: TrainingApprovalFilterStatus) => {
    setStatus(next);
    setSuccess(null);
  };
  const emptyTitle = status === "pending_approval"
    ? "No trainings awaiting approval"
    : status === "changes_requested"
      ? "No trainings with requested changes"
      : status === "rejected"
        ? "No rejected trainings"
        : "No approved trainings";
  const emptyText = status === "pending_approval"
    ? "Submitted trainings will appear here when they need review."
    : status === "changes_requested"
      ? "Trainings with requested changes will appear here until they are resubmitted."
      : status === "rejected"
        ? "Rejected trainings remain available here for audit."
        : "Approved trainings will appear here once the backend records the approved state.";
  const description = status === "pending_approval"
    ? "Review trainings submitted by enterprises for approval."
    : status === "changes_requested"
      ? "Review trainings waiting for an Enterprise Admin revision."
      : status === "rejected"
        ? "Audit rejected trainings and their reviewer feedback."
        : "Trainings approved and awaiting publication.";

  return <section id="approval-type-trainings-panel" role="tabpanel" aria-labelledby="approval-type-trainings-tab">
    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.14em] text-[#7f9d94]">TRAINING APPROVALS</p>
        <h2 className="mt-1 text-xl font-bold text-[#06201c]">Training approvals</h2>
        <p className="mt-1 text-sm text-[#52736a]">{description}</p>
      </div>
      {list ? <p className="font-bold text-[#1f6a58]">{list.pagination.total} {label}</p> : null}
    </div>

    <div role="tablist" aria-label="Training approval status" className="mt-5 flex flex-wrap gap-2 border-b border-[#d7e5df]">
      {TRAINING_APPROVAL_FILTER_STATUSES.map((filterStatus) => (
        <StatusTab
          key={filterStatus}
          id={statusTabId(filterStatus)}
          active={status === filterStatus}
          onClick={() => switchStatus(filterStatus)}
        >
          {trainingApprovalFilterStatusLabel(filterStatus)}
        </StatusTab>
      ))}
    </div>

    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="block max-w-md flex-1">
        <span className="sr-only">Search trainings</span>
        <input type="search" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Search trainings..." className="h-10 w-full rounded-xl border border-[#d7e5df] px-4 outline-none focus:border-[#1f6a58] focus:ring-2 focus:ring-[#1f6a58]/20" />
      </label>
      <label className="block">
        <span className="mr-2 text-xs font-bold text-[#52736a]">Enterprise</span>
        <select aria-label="Filter trainings by enterprise" value={enterpriseId} onChange={(event) => setEnterpriseId(event.target.value)} className={filterInputClass}>
          <option value="">All enterprises</option>
          {enterpriseOptions.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mr-2 text-xs font-bold text-[#52736a]">Delivery mode</span>
        <select aria-label="Filter trainings by delivery mode" value={deliveryMode} onChange={(event) => setDeliveryMode(event.target.value)} className={filterInputClass}>
          <option value="">All delivery modes</option>
          {TRAINING_DELIVERY_MODES.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
        </select>
      </label>
    </div>
    {success ? <p role="status" className="mt-5 rounded-xl bg-[#e9f4ee] p-4 font-semibold text-[#1f6a58]">{success}</p> : null}

    <div id="training-approval-events" role="tabpanel" aria-labelledby={statusTabId(status)}>
      {active.isLoading ? <div role="status" className="mt-6 space-y-3">{[1, 2, 3].map((number) => <div key={number} className="h-32 animate-pulse rounded-2xl bg-[#edf3f0]" />)}</div> : null}
      {active.isError ? <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm"><p role="alert" className="font-semibold text-[#b42318]">Unable to load {label.toLowerCase()} trainings.</p><button type="button" onClick={() => void active.refetch()} className="mt-3 font-semibold text-[#1f6a58] underline">Retry</button></div> : null}
      {!active.isLoading && !active.isError && list?.items.length === 0 ? <div className="mt-6 rounded-2xl bg-white p-10 text-center shadow-sm"><p className="font-bold">{emptyTitle}</p><p className="mt-2 text-sm text-[#52736a]">{emptyText}</p></div> : null}
      {!active.isLoading && !active.isError && list?.items.length ? <>
        <div className="mt-6 space-y-4">{list.items.map((training) => <ApprovalTrainingCard key={`${training.id}-${training.status}`} training={training} label={label} onReview={() => setSelectedId(training.id)} />)}</div>
        {selectedId ? <div ref={reviewPanelRef} className="scroll-mt-24"><ReviewPanel selectedId={selectedId} reviewQuery={reviewQuery} approval={approval} onClose={() => setSelectedId(null)} /></div> : null}
        {list.pagination.total_pages > 1 ? <nav aria-label={`${label} Training pages`} className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="h-10 rounded-full border border-[#1f6a58] px-4 text-sm font-bold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-50">Previous</button><span className="text-sm text-[#52736a]">Page {page} of {list.pagination.total_pages}</span><button type="button" disabled={page >= list.pagination.total_pages} onClick={() => setPage(page + 1)} className="h-10 rounded-full border border-[#1f6a58] px-4 text-sm font-bold text-[#1f6a58] disabled:cursor-not-allowed disabled:opacity-50">Next</button></nav> : null}
      </> : null}
    </div>
  </section>;
}

function StatusTab({ id, active, onClick, children }: { id: string; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button id={id} type="button" role="tab" aria-selected={active} aria-controls="training-approval-events" onClick={onClick} className={active ? "border-b-2 border-[#1f6a58] -mb-px px-4 py-3 font-bold text-[#1f6a58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58] focus-visible:ring-offset-2" : "px-4 py-3 font-bold text-[#52736a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58] focus-visible:ring-offset-2"}>{children}</button>;
}

function ApprovalTrainingCard({ training, label, onReview }: { training: TrainingApprovalListItem; label: string; onReview: () => void }) {
  const [imageFailed, setImageFailed] = useState(false);
  const primaryImage = training.primary_image?.trim() ?? "";
  const hasPrimaryImage = primaryImage.length > 0 && !imageFailed;
  const numericPrice = Number(training.price);
  const price = !training.price?.trim() || (Number.isFinite(numericPrice) && numericPrice === 0)
    ? "Free"
    : [training.price, training.currency].filter(Boolean).join(" ");
  const hasSchedule = Boolean(training.start_date || training.end_date || training.start_time || training.end_time);
  const schedule = formatTrainingScheduleRange({
    startDate: training.start_date,
    startTime: training.start_time,
    endDate: training.end_date,
    endTime: training.end_time,
  });

  return <article className="min-h-[136px] rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5">
    <div className="flex h-full flex-col gap-4 sm:min-h-[96px] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-4">
        <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#1f6a58] to-[#8ac7a7]">
          {hasPrimaryImage ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={primaryImage} alt="" aria-hidden="true" onError={() => setImageFailed(true)} className="h-full w-full object-cover object-center" /><div aria-hidden="true" className="absolute inset-0 bg-[#06201c]/25" /></> : <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(255,255,255,0.3)_0_1px,transparent_1px)] bg-[length:20px_20px]" />}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold text-[#06201c]">{training.title}</h3><span className="rounded-full bg-[#e9f4ee] px-3 py-1 text-xs font-bold text-[#1f6a58]">{label}</span></div>
          <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm text-[#52736a] sm:grid-cols-2">
            <ApprovalField label="Enterprise"><EnterpriseDisplayName enterpriseId={training.enterprise_id} eventEnterpriseName={training.enterprise_name} /></ApprovalField>
            <ApprovalField label="Delivery mode">{deliveryModeLabel(training.delivery_mode)}</ApprovalField>
            <ApprovalField label="Category">{training.category || "Not provided"}</ApprovalField>
            <ApprovalField label="Price">{price}</ApprovalField>
            {hasSchedule ? <ApprovalField label="Schedule">{schedule}</ApprovalField> : null}
            <ApprovalField label="Submitted">{formatDate(training.created_at)}</ApprovalField>
          </dl>
        </div>
      </div>
      <button type="button" onClick={onReview} className="h-10 shrink-0 rounded-full border border-[#1f6a58] px-4 text-sm font-bold text-[#1f6a58] transition-colors hover:bg-[#f1f7f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58] focus-visible:ring-offset-2">Review</button>
    </div>
  </article>;
}

function ApprovalField({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0"><dt className="font-semibold text-[#06201c]">{label}</dt><dd className="mt-0.5 break-words">{children}</dd></div>;
}

function ReviewPanel({
  selectedId,
  reviewQuery,
  approval,
  onClose,
}: {
  selectedId: string;
  reviewQuery: { data?: TrainingApprovalReview; isLoading: boolean; isError: boolean; refetch: () => Promise<unknown> };
  approval: { isPending: boolean; isError: boolean; mutate: (variables: ApprovalMutationVariables) => void };
  onClose: () => void;
}) {
  const training = reviewQuery.data;
  return (
    <section aria-labelledby="training-review-title" className="mt-6 rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#7f9d94]">READ-ONLY TRAINING REVIEW</p>
          <h2 id="training-review-title" className="mt-1 text-xl font-bold text-[#06201c]">{training?.title ?? "Training review"}</h2>
        </div>
        <button type="button" onClick={onClose} className="rounded-md px-2 py-1 font-semibold text-[#1f6a58] underline transition-colors hover:bg-[#f1f7f4] hover:text-[#185746] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58] focus-visible:ring-offset-2">Close</button>
      </div>
      {!training ? (
        reviewQuery.isLoading ? (
          <div role="status" className="mt-5 space-y-3"><div className="h-8 animate-pulse rounded bg-[#edf3f0]" /><div className="h-24 animate-pulse rounded bg-[#edf3f0]" /></div>
        ) : (
          <div className="mt-5">
            <p role="alert" className="font-semibold text-[#b42318]">{reviewQuery.isError ? "Unable to load the full training dossier." : "Training details are unavailable."}</p>
            <button type="button" onClick={() => void reviewQuery.refetch()} className="mt-3 font-semibold text-[#1f6a58] underline">Retry</button>
          </div>
        )
      ) : (
        <TrainingApprovalReviewPanel
          training={training}
          approvalPending={approval.isPending}
          approvalError={approval.isError ? "Unable to apply this Training approval decision. Please try again." : null}
          onDecision={(action, reason) => approval.mutate({ trainingId: selectedId, action, reason })}
        />
      )}
    </section>
  );
}
