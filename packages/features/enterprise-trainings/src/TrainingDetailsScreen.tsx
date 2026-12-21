"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { formatTrainingDateTimeValue, formatTrainingScheduleRange } from "@ihp/shared";

import TrainingActionsMenu from "./TrainingActionsMenu";
import { ParticipantDashboardCard, ProviderDashboardCard } from "./dashboard-cards";
import { TrainingAssessmentsTab, TrainingAttendanceTab, TrainingContentTab, TrainingEnrolmentsTab, TrainingLiveTab, TrainingReviewsTab, type TrainingReviewStatusFilter, TRAINING_REVIEW_STATUS_OPTIONS, TrainingSectionsTab } from "./TrainingDetailsSections";
import { displayValue, formatTrainingDate, formatTrainingDateTime, formatTrainingPrice, formatTrainingScheduleDateTime, formatTrainingScheduleTime, getTrainingModerationTimestamp, humanizeLabel } from "./detail-formatters";
import { getTrainingStatusBadgeClass, getTrainingStatusLabel } from "./training-status";
import { getTrainingAdminNotes, getTrainingById, downloadTrainingNotesPdf, getTrainingMeetingLink, getTrainingModerationHistory, publishTrainingEnterprise, getTrainingParticipantDashboard, getTrainingProviderDashboard, TrainingsApiError } from "./trainings.service";
import TrainingCalendarAction from "./TrainingCalendarAction";
import { getTrainingMediaPreviewUrl } from "./training-media-url";
import { normalizeTrainingDisplayMedia, normalizeTrainingDisplayUrl } from "./training-media-display";
import { useActiveTrainingFormConfiguration, useTrainingHistoricalFormConfiguration } from "./training-form-configuration.queries";
import { hydrateConfiguredCustomValues, resolveTrainingCustomValueSections } from "./training-custom-values";
import {
  buildTrainingConfiguredDisplaySections,
  getTrainingConfiguredFieldAliases,
  normalizeTrainingConfiguredKey,
  resolveTrainingConfiguredFieldValue,
  type TrainingDisplayValueKind,
} from "./training-configured-display";
import { TrainingConfiguredValueView } from "./TrainingConfiguredValueView";
import { ActiveMediaPreview, TrainingImageThumbnail, TrainingMediaModal, TrainingVideoInlinePlayer } from "./TrainingMediaComponents";
import { ContextualModuleBlogsTab } from "@ihp/enterprise-dashboard";
import { syncBlogGovernanceFromServer } from "@ihp/shared";

type TrainingDetailsTab = "details" | "content" | "sections" | "enrolments" | "attendance" | "assessments" | "reviews" | "live" | "dashboards" | "blogs";

function isTrainingBlogsEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem("ihp.blogs.governance.v1");
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    const modules = parsed.modules ?? parsed;
    return typeof modules.trainings === "boolean" ? modules.trainings : true;
  } catch {
    return true;
  }
}

const trainingDetailsTabs: ReadonlyArray<{ id: TrainingDetailsTab; label: string }> = [
  { id: "details", label: "Details" },
  { id: "content", label: "Content" },
  { id: "sections", label: "Sessions & Lessons" },
  { id: "enrolments", label: "Enrolments" },
  { id: "attendance", label: "Attendance" },
  { id: "assessments", label: "Assessments" },
  { id: "reviews", label: "Reviews" },
  { id: "live", label: "Live & Discussions" },
  { id: "dashboards", label: "Dashboards" },
  { id: "blogs", label: "Blogs & News" },
];

function formatLearningObjectives(value: unknown): string {
  const objectives = Array.isArray(value)
    ? value.filter((objective): objective is string => typeof objective === "string")
    : typeof value === "string"
      ? value.split(/\r?\n/)
      : [];
  return objectives.map((objective) => objective.trim()).filter(Boolean).join(", ") || "—";
}

/** Shows the latest super-admin reject / request-changes note on the Training detail page. */
function AdminNoteBanner({ trainingId, status }: { trainingId: string; status: string }) {
  const adminNotesQuery = useQuery({
    queryKey: ["trainings", trainingId, "admin-notes"],
    queryFn: () => getTrainingAdminNotes(trainingId),
    enabled: Boolean(trainingId),
    staleTime: 30_000,
    retry: 1,
  });

  const data = adminNotesQuery.data;
  let note: string | null = null;
  let by: string | null = null;
  let reviewedAt: string | null = null;
  if (typeof data === "string") {
    note = data.trim() || null;
  } else if (data && typeof data === "object" && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    note = [record.last_admin_notes, record.note, record.message, record.reason, record.comment, record.notes, record.admin_note, record.rejection_reason]
      .find((value): value is string => typeof value === "string" && value.trim().length > 0) ?? null;
    by = typeof record.performed_by === "string" && record.performed_by.trim() ? record.performed_by : typeof record.admin_name === "string" && record.admin_name.trim() ? record.admin_name : null;
    reviewedAt = typeof record.created_at === "string" ? record.created_at : typeof record.performed_at === "string" ? record.performed_at : null;
  }
  return (
    <section role="status" className="mt-6 rounded-2xl border border-[#eadbb8] bg-[#fffaf0] px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8a5a00]">
            {status === "needs_revision" ? "Needs Revision" : "Training not approved"}
          </p>
          {by || reviewedAt ? (
            <p className="mt-1 text-xs text-[#8a6b37]">
              {[by ? `Reviewed by ${by}` : null, reviewedAt ? formatTrainingDateTime(reviewedAt) : null].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          {adminNotesQuery.isLoading ? <p role="status" className="mt-2 text-sm text-[#6b5a1e]">Loading Super Admin feedback...</p> : null}
          {adminNotesQuery.isError ? (
            <div className="mt-2">
              <p role="alert" className="text-sm font-semibold text-[#b42318]">Unable to load Super Admin feedback.</p>
              <button type="button" onClick={() => void adminNotesQuery.refetch()} className="mt-1 text-sm font-semibold text-[#1f6a58] underline">Retry</button>
            </div>
          ) : null}
          {note ? <p className="mt-2 text-sm leading-6 text-[#6b5a1e]">{note}</p> : null}
        </div>
        {(status === "needs_revision" || status === "rejected") ? (
          <Link
            href={`/admin/trainings/${trainingId}/edit`}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#8a5a00] px-4 text-sm font-bold text-white hover:bg-[#704900]"
          >
            Edit training
          </Link>
        ) : null}
      </div>
      <p className="mt-3 text-xs leading-5 text-[#8a6b37]">
        {status === "needs_revision"
          ? "Update the requested details, then choose “Submit for approval” from Training actions."
          : "Update the Training based on the Super Admin feedback, then choose “Submit for approval” from Training actions."}
      </p>
    </section>
  );
}

function ParticipantToolbar({ trainingId, status, trainingMeetingLink }: { trainingId: string; status: string; trainingMeetingLink?: string | null }) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [meetingLink, setMeetingLink] = useState<string | null>(null);
  const [moderationExpanded, setModerationExpanded] = useState(status === "needs_revision" || status === "rejected");
  useEffect(() => {
    if (!feedback) return;
    const timeoutId = window.setTimeout(() => setFeedback(null), 6000);
    return () => window.clearTimeout(timeoutId);
  }, [feedback]);
  const fileDownload = (data: { blob: Blob; filename: string | null }, fallback: string, success: string) => {
    const url = URL.createObjectURL(data.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = data.filename || fallback;
    anchor.click();
    URL.revokeObjectURL(url);
    setFeedback(success);
  };

  const notesMutation = useMutation({
    mutationFn: () => downloadTrainingNotesPdf(trainingId),
    onSuccess: (data) => fileDownload(data, `training-${trainingId}-notes.pdf`, "Training notes downloaded."),
    onError: (error) => setFeedback(error instanceof TrainingsApiError ? error.message : "Unable to download training notes."),
  });

  const meetingMutation = useMutation({
    mutationFn: () => getTrainingMeetingLink(trainingId),
    onSuccess: (data) => {
      const record = data && typeof data === "object" ? data as Record<string, unknown> : null;
      const link =
        typeof data === "string"
          ? data
          : typeof record?.meeting_link === "string"
            ? record.meeting_link
            : typeof record?.url === "string"
              ? record.url
              : null;
      if (typeof link === "string" && link) {
        setMeetingLink(link);
        setFeedback("Meeting link loaded.");
      } else {
        const trainingLink = typeof trainingMeetingLink === "string" ? trainingMeetingLink.trim() : "";
        if (trainingLink) {
          setMeetingLink(trainingLink);
          setFeedback("Meeting link loaded from the training configuration.");
        } else {
          setFeedback("No meeting link available.");
        }
      }
    },
    onError: (error) => {
      const trainingLink = typeof trainingMeetingLink === "string" ? trainingMeetingLink.trim() : "";
      if (trainingLink) {
        setMeetingLink(trainingLink);
        setFeedback("Meeting link loaded from the training configuration.");
      } else {
        setFeedback(error instanceof TrainingsApiError ? error.message : "Unable to get meeting link.");
      }
    },
  });

  const moderationQuery = useQuery({
    queryKey: ["trainings", trainingId, "moderation-history"],
    queryFn: () => getTrainingModerationHistory(trainingId),
    enabled: moderationExpanded && Boolean(trainingId),
    staleTime: 30_000,
  });

  const moderationHistory = Array.isArray(moderationQuery.data) ? moderationQuery.data : [];

  return (
    <div className="mt-4 rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <TrainingCalendarAction trainingId={trainingId} />
        <button type="button" onClick={() => notesMutation.mutate()} disabled={notesMutation.isPending} className="h-9 rounded-full border border-[#8a5a00] px-4 text-xs font-bold text-[#8a5a00] hover:bg-[#fffaf0] disabled:opacity-60">
          {notesMutation.isPending ? "..." : "Notes PDF"}
        </button>
        <button type="button" onClick={() => {
          const trainingLink = typeof trainingMeetingLink === "string" ? trainingMeetingLink.trim() : "";
          if (trainingLink) {
            setMeetingLink(trainingLink);
            setFeedback("Meeting link loaded from the training configuration.");
          } else {
            meetingMutation.mutate();
          }
        }} disabled={meetingMutation.isPending} className="h-9 rounded-full border border-[#7c3aed] px-4 text-xs font-bold text-[#7c3aed] hover:bg-[#f5f3ff] disabled:opacity-60">
          {meetingMutation.isPending ? "..." : "Meeting Link"}
        </button>
        <button type="button" onClick={() => setModerationExpanded(!moderationExpanded)} className="h-9 rounded-full border border-[#d7e5df] px-4 text-xs font-bold text-[#52736a] hover:bg-white">
          {moderationExpanded ? "Hide review history" : "Review history"}
        </button>
      </div>
      {feedback ? <p role="status" className="mt-3 rounded-xl border border-[#bce8d1] bg-[#effaf4] px-4 py-2 text-xs font-semibold text-[#167550]">{feedback}</p> : null}
      {meetingLink ? (
        <div className="mt-3 rounded-xl border border-[#d8c9f5] bg-[#faf8ff] px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[.08em] text-[#6b4bb5]">Training meeting link</p>
          <a href={meetingLink} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all text-sm font-semibold text-[#5b3fa3] underline">{meetingLink}</a>
        </div>
      ) : null}
      {moderationExpanded ? (
        <div className="mt-3 space-y-2">
          <h3 className="text-sm font-bold text-[#31594d]">Review history</h3>
          {moderationQuery.isLoading ? <p role="status" className="text-xs text-[#52736a]">Loading review history...</p> : null}
          {moderationQuery.isError ? (
            <div className="rounded-xl border border-[#f0d1c9] bg-[#fff7f6] p-3">
              <p role="alert" className="text-xs font-semibold text-[#b42318]">Unable to load review history.</p>
              <button type="button" onClick={() => void moderationQuery.refetch()} className="mt-2 text-xs font-semibold text-[#1f6a58] underline">
                Retry
              </button>
            </div>
          ) : null}
          {moderationHistory.length === 0 && !moderationQuery.isLoading && !moderationQuery.isError ? <p className="text-xs text-[#7f9d94]">No review history is available.</p> : null}
          {moderationHistory.map((raw, index) => {
            const record = raw as Record<string, unknown>;
            const action = typeof record.action === "string" ? record.action : typeof record.status === "string" ? record.status : "";
            const note = [record.note, record.message, record.reason, record.comment].find((v): v is string => typeof v === "string" && v.trim().length > 0);
            const performedBy = typeof record.performed_by === "string" ? record.performed_by : null;
            const performedAt = getTrainingModerationTimestamp(record);
            return (
              <div key={index} className="rounded-xl border border-[#e1ebe6] bg-white p-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#eef4ff] px-2 py-0.5 text-[10px] font-bold text-[#2563eb]">{humanizeLabel(action)}</span>
                  {performedBy ? <span className="text-[10px] text-[#7f9d94]">by {performedBy}</span> : null}
                </div>
                <p className="mt-1 text-[10px] text-[#7f9d94]">{performedAt ? formatTrainingDateTime(performedAt) : "Date and time unavailable from the history record"}</p>
                {note ? <p className="mt-1 text-xs text-[#52736a]">{note}</p> : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  const normalizedValue = value.trim().toLowerCase();
  if (
    !normalizedValue ||
    normalizedValue === "—" ||
    normalizedValue === "undefined" ||
    normalizedValue === "null" ||
    /^not provided(?:\s+not provided)*$/.test(normalizedValue)
  ) {
    return null;
  }

  return (
    <div className="training-detail-item">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{label}</p>
      <p className="mt-1 break-words text-sm font-normal text-[#06201c]">{value}</p>
    </div>
  );
}

function DetailGroupHeading({ children }: { children: string }) {
  return (
    <div className="training-detail-group-heading col-span-full border-b border-[#edf3f0] pb-2 pt-2 first:pt-0">
      <h4 className="text-sm font-bold text-[#1f6a58]">{children}</h4>
    </div>
  );
}

function toTrainingDisplayValueKind(type: string | undefined): TrainingDisplayValueKind {
  switch (type) {
    case "rich_text": return "rich_text";
    case "checkbox": return "boolean";
    case "media_upload": case "image": return "image";
    case "video": return "video";
    case "file_upload": case "document": return "document";
    case "url": return "url";
    case "tags": case "multiselect": return "tags";
    default: return "text";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads a link from a scalar or one of the composite shapes returned by the API. */
function firstMeetingLink(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!isRecord(value)) return null;
  for (const key of ["meeting_link", "meetingLink", "url", "link", "join_url", "online_meeting_link", "value"]) {
    const candidate: unknown = value[key];
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (isRecord(candidate) && candidate !== value) {
      const nested = firstMeetingLink(candidate);
      if (nested) return nested;
    }
  }
  return null;
}

/** Reads delivery-shaped custom-value records only, ignoring unrelated URL fields. */
function meetingLinkFromComposite(value: unknown): string | null {
  return isRecord(value) ? firstMeetingLink(value) : null;
}

/** Resolves the meeting link across entity, delivery detail, and custom-value shapes. */
function resolveTrainingMeetingLink(
  record: Record<string, unknown>,
  customValues: Record<string, unknown>,
): string | null {
  const deliveryDetails = isRecord(record.delivery_details) ? record.delivery_details : {};
  const deliveryInstructions = isRecord(record.delivery_instructions) ? record.delivery_instructions : {};
  return [
    record.meeting_link,
    record.meetingLink,
    record.join_url,
    record.meeting_url,
    record.online_meeting_link,
    deliveryDetails.meeting_link,
    deliveryDetails.meetingLink,
    deliveryDetails.url,
    deliveryInstructions.meeting_link,
    customValues.meeting_link,
    customValues.meetingLink,
    customValues.meeting_url,
    customValues.join_url,
    customValues.online_meeting_link,
    ...Object.values(customValues).map(meetingLinkFromComposite),
  ].map(firstMeetingLink).find((link): link is string => Boolean(link)) ?? null;
}

function DetailLinkItem({ label, value }: { label: string; value: unknown }) {
  const url = normalizeTrainingDisplayUrl(value);
  return (
    <div className="training-detail-item min-w-0">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{label}</p>
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex items-center gap-1 break-all text-sm font-semibold text-[#1f6a58] underline hover:text-[#06201c]"
        >
          {url}
          <svg className="inline-block h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      ) : (
        <p className="mt-1 text-sm font-medium text-[#7f9d94]">Not provided</p>
      )}
    </div>
  );
}

interface TrainingDetailsScreenProps {
  managementActions?: boolean;
}

/** Renders every supported field from a single authenticated Training response. */
export default function TrainingDetailsScreen(props: TrainingDetailsScreenProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm" aria-live="polite" aria-busy="true">
          <div className="animate-pulse space-y-4">
            <div className="h-8 w-3/4 rounded-lg bg-[#edf3f0]" />
            <div className="h-4 w-1/2 rounded bg-[#edf3f0]" />
            <div className="h-32 rounded-xl bg-[#edf3f0]" />
            <div className="h-20 rounded-xl bg-[#edf3f0]" />
          </div>
          <p className="sr-only">Loading training…</p>
        </div>
      }
    >
      <TrainingDetailsContent {...props} />
    </Suspense>
  );
}

function TrainingDetailsContent({
  managementActions = true,
}: TrainingDetailsScreenProps) {
  const { trainingId } = useParams<{ trainingId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedInitialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<TrainingDetailsTab>(
    () => (trainingDetailsTabs.some((tab) => tab.id === requestedInitialTab) ? (requestedInitialTab as TrainingDetailsTab) : "details"),
  );
  const [notificationReviewId, setNotificationReviewId] = useState<string | undefined>(() => searchParams.get("review_id") ?? undefined);
  const [openReviewAudit, setOpenReviewAudit] = useState(() => searchParams.get("show_audit") === "true");
  const [trainingBlogsActive, setTrainingBlogsActive] = useState(isTrainingBlogsEnabled);
  useEffect(() => {
    const handleUpdate = () => {
      const next = isTrainingBlogsEnabled();
      setTrainingBlogsActive((prev) => (prev === next ? prev : next));
    };
    window.addEventListener("ihp:blogs-governance-updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);
    void syncBlogGovernanceFromServer().then(() => handleUpdate()).catch(() => {});
    return () => {
      window.removeEventListener("ihp:blogs-governance-updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);
  const [discussionId, setDiscussionId] = useState<string | undefined>(() => searchParams.get("discussion_id") ?? undefined);
  const [activeDetailMedia, setActiveDetailMedia] = useState<ActiveMediaPreview | null>(null);
  const closeDetailMedia = useCallback(() => setActiveDetailMedia(null), []);

  const tabParam = searchParams.get("tab");
  const reviewIdParam = searchParams.get("review_id");
  const showAuditParam = searchParams.get("show_audit");
  const discussionIdParam = searchParams.get("discussion_id");

  useEffect(() => {
    if (tabParam && trainingDetailsTabs.some((tab) => tab.id === tabParam)) {
      setActiveTab((prev) => (prev === tabParam ? prev : (tabParam as TrainingDetailsTab)));
    }
    const nextReviewId = reviewIdParam ?? undefined;
    setNotificationReviewId((prev) => (prev === nextReviewId ? prev : nextReviewId));
    const nextShowAudit = showAuditParam === "true";
    setOpenReviewAudit((prev) => (prev === nextShowAudit ? prev : nextShowAudit));
    const nextDiscussionId = discussionIdParam ?? undefined;
    setDiscussionId((prev) => (prev === nextDiscussionId ? prev : nextDiscussionId));
  }, [tabParam, reviewIdParam, showAuditParam, discussionIdParam]);
  const trainingQuery = useQuery({
    queryKey: ["trainings", "detail", trainingId],
    queryFn: () => getTrainingById(trainingId),
    enabled: Boolean(trainingId),
    staleTime: 30_000,
    retry: 1,
  });
  const historicalFormQuery = useTrainingHistoricalFormConfiguration(trainingId, Boolean(trainingId));
  const activeFormQuery = useActiveTrainingFormConfiguration(true);
  const formConfig = historicalFormQuery.data ?? activeFormQuery.data ?? null;

  const rawTraining = trainingQuery.data;
  const rawTrainingRecord = (rawTraining as unknown as Record<string, unknown>) ?? {};

  const trainingLessonDefaults = useMemo(() => ({
    meetingProvider: rawTraining?.meeting_provider ?? "",
    meetingLink: rawTraining?.meeting_link ?? "",
    deliveryInstructions: rawTraining?.delivery_instructions ?? "",
    venue: rawTraining?.venue ?? "",
    address: rawTraining?.address ?? "",
    startDate: rawTraining?.start_date ?? "",
    startTime: typeof rawTrainingRecord.start_time === "string" ? rawTrainingRecord.start_time : "",
    endDate: rawTraining?.end_date ?? "",
    endTime: typeof rawTrainingRecord.end_time === "string" ? rawTrainingRecord.end_time : "",
  }), [
    rawTraining?.meeting_provider,
    rawTraining?.meeting_link,
    rawTraining?.delivery_instructions,
    rawTraining?.venue,
    rawTraining?.address,
    rawTraining?.start_date,
    rawTrainingRecord.start_time,
    rawTraining?.end_date,
    rawTrainingRecord.end_time,
  ]);

  if (trainingQuery.isLoading) {
    return (
      <div className="rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm" aria-live="polite" aria-busy="true">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-3/4 rounded-lg bg-[#edf3f0]" />
          <div className="h-4 w-1/2 rounded bg-[#edf3f0]" />
          <div className="h-32 rounded-xl bg-[#edf3f0]" />
          <div className="h-20 rounded-xl bg-[#edf3f0]" />
        </div>
        <p className="sr-only">Loading training…</p>
      </div>
    );
  }

  if (trainingQuery.isError) {
    return (
      <div className="rounded-2xl border border-[#f3d5d1] bg-[#fff7f6] px-8 py-12 text-center shadow-sm" role="alert">
        <p className="mt-3 text-base font-bold text-[#b42318]">We could not load this training</p>
        <p className="mt-2 text-sm leading-5 text-[#6b5a52]">{(trainingQuery.error as Error).message || "It may have been deleted or you don’t have access. Try again or go back to Trainings."}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => void trainingQuery.refetch()} className="inline-flex h-10 items-center justify-center rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#195646]">Try again</button>
          <a href="/admin/trainings" className="inline-flex h-10 items-center justify-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">Back to Trainings</a>
        </div>
      </div>
    );
  }

  if (!trainingQuery.data) return null;

  const training = trainingQuery.data;
  const trainingRecord = training as unknown as Record<string, unknown>;
  const faqsList = Array.isArray(trainingRecord.faqs)
    ? trainingRecord.faqs.filter((faq): faq is Record<string, unknown> => Boolean(faq) && typeof faq === "object" && !Array.isArray(faq))
    : [];
  const rawTrainingCustomValues = trainingRecord.custom_values ?? trainingRecord.customValues;
  const trainingCustomValues: Record<string, unknown> = Array.isArray(rawTrainingCustomValues)
    ? rawTrainingCustomValues.reduce((acc, item) => {
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const entry = item as Record<string, unknown>;
          const key = entry.field_id ?? entry.id ?? entry.key ?? entry.label;
          if (key != null && entry.value !== undefined) acc[String(key)] = entry.value;
          if (entry.label != null && entry.value !== undefined) acc[String(entry.label)] = entry.value;
        }
        return acc;
      }, {} as Record<string, unknown>)
    : rawTrainingCustomValues && typeof rawTrainingCustomValues === "object"
      ? rawTrainingCustomValues as Record<string, unknown>
      : {};
  const resolvedMeetingLink = resolveTrainingMeetingLink(trainingRecord, trainingCustomValues);
  const configuredFields = (Array.isArray(formConfig?.sections) ? formConfig.sections : []).flatMap((section) => (Array.isArray(section.fields) ? section.fields : []));
  const getScheduleValue = (key: "start_date" | "end_date" | "start_time" | "end_time" | "enrolment_start" | "enrolment_end"): string | null => {
    const camelKey = key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
    const scheduleRecord = trainingRecord.schedule && typeof trainingRecord.schedule === "object" && !Array.isArray(trainingRecord.schedule)
      ? trainingRecord.schedule as Record<string, unknown>
      : {};
    const directValue = [trainingRecord[key], trainingRecord[camelKey], scheduleRecord[key], scheduleRecord[camelKey]]
      .find((candidate): candidate is string => typeof candidate === "string" && candidate.trim().length > 0);
    if (directValue) return directValue;
    const normalizeKey = (value: string) => value.trim().replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^(core|custom)_/, "").replace(/^_+|_+$/g, "");
    const configuredField = configuredFields.find((field) => [field.key, field.apiKey ?? "", field.stable_key ?? "", field.label]
      .some((alias) => normalizeKey(alias) === key));
    if (!configuredField) return null;
    if (Array.isArray(rawTrainingCustomValues)) {
      const stored = rawTrainingCustomValues.find((entry) => entry && typeof entry === "object"
        && "field_id" in entry && entry.field_id === configuredField.id) as { value?: unknown } | undefined;
      if (typeof stored?.value === "string" && stored.value.trim()) return stored.value;
    }
    const customKeys = [configuredField.key, configuredField.apiKey, configuredField.stable_key, configuredField.id]
      .filter((candidate): candidate is string => Boolean(candidate));
    const customValue = customKeys.map((customKey) => trainingCustomValues[customKey])
      .find((candidate): candidate is string => typeof candidate === "string" && candidate.trim().length > 0);
    return customValue ?? null;
  };
  const customSections = resolveTrainingCustomValueSections(training, formConfig, "Additional Configuration");
  const scheduleStartDate = getScheduleValue("start_date");
  const scheduleStartTime = getScheduleValue("start_time");
  const scheduleEndDate = getScheduleValue("end_date");
  const scheduleEndTime = getScheduleValue("end_time");
  const scheduleLabel = formatTrainingScheduleRange({
    startDate: scheduleStartDate,
    startTime: scheduleStartTime,
    endDate: scheduleEndDate,
    endTime: scheduleEndTime,
  });
  const hasSchedule = Boolean(scheduleStartDate || scheduleStartTime || scheduleEndDate || scheduleEndTime);

  const galleryImages = Array.isArray(trainingRecord.gallery_images)
    ? (trainingRecord.gallery_images as unknown[]).filter((img): img is string => typeof img === "string" && img.trim().length > 0)
    : [];
  const promoVideo = typeof trainingRecord.promotional_video === "string" && trainingRecord.promotional_video.trim()
    ? trainingRecord.promotional_video.trim()
    : typeof trainingRecord.promotional_video_url === "string" && trainingRecord.promotional_video_url.trim()
      ? trainingRecord.promotional_video_url.trim()
      : null;
  const docsList = Array.isArray(trainingRecord.documents)
    ? (trainingRecord.documents as unknown[])
    : Array.isArray(trainingRecord.notes_documents)
      ? (trainingRecord.notes_documents as unknown[])
      : [];
  const notesPdf = typeof trainingRecord.notes_pdf_url === "string" && trainingRecord.notes_pdf_url.trim()
    ? trainingRecord.notes_pdf_url.trim()
    : null;
  const promoPrice = trainingRecord.promo_price ?? trainingRecord.promoPrice ?? trainingCustomValues.promo_price ?? trainingCustomValues.promoPrice;
  const couponCode = trainingRecord.coupon_code ?? trainingRecord.couponCode ?? trainingCustomValues.coupon_code ?? trainingCustomValues.couponCode;
  const pricingType = [trainingRecord.pricing_type, trainingRecord.pricingType]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0)?.trim().toLowerCase();
  const isFreeTraining = pricingType === "free" || (!pricingType && (training.price === null || training.price === undefined || training.price.trim() === ""));
  const legacySessions = Array.isArray(trainingRecord.sessions) ? trainingRecord.sessions as Array<Record<string, unknown>> : [];
  const primaryImageUrl = getTrainingMediaPreviewUrl(training.primary_image);

  const configuredValueSources = {
    record: trainingRecord,
    customValues: trainingCustomValues,
    hydratedCustomValues: hydrateConfiguredCustomValues(training, formConfig),
  };
  const configuredDetailSections = formConfig ? buildTrainingConfiguredDisplaySections(formConfig, (field, aliases) => {
    // The title is already the page heading; every other configured value is projected once.
    if (aliases.includes("title")) return undefined;
    return resolveTrainingConfiguredFieldValue(field, aliases, configuredValueSources);
  }) : [];
  const coveredConfiguredKeys = new Set(configuredFields
    .flatMap((field) => [...getTrainingConfiguredFieldAliases(field), field.id, field.label])
    .map((key) => normalizeTrainingConfiguredKey(key))
    .filter(Boolean));
  const isConfiguredDetailField = (key: string): boolean => coveredConfiguredKeys.has(normalizeTrainingConfiguredKey(key));

  const renderedConfiguredKeys = new Set(
    configuredDetailSections
      .flatMap((section) => section.fields)
      .flatMap((field) => [field.id, field.label, ...(field.aliases ?? [])])
      .map((key) => normalizeTrainingConfiguredKey(key))
      .filter(Boolean),
  );

  const galleryMediaItems = normalizeTrainingDisplayMedia(trainingRecord.gallery_images, "image");
  const promoVideoItems = normalizeTrainingDisplayMedia(promoVideo, "video");
  const documentItems = normalizeTrainingDisplayMedia(
    [...docsList, ...(notesPdf ? [{ name: "Notes PDF", url: notesPdf }] : [])],
    "document",
  );
  const showLegacyGalleryMedia = galleryMediaItems.length > 0 && !isConfiguredDetailField("gallery_images");
  const showLegacyPromoVideo = promoVideoItems.length > 0 && !isConfiguredDetailField("promotional_video");
  const showLegacyDocuments = documentItems.length > 0
    && !isConfiguredDetailField("documents")
    && !isConfiguredDetailField("notes_pdf_url");
  const hasLegacyMedia = showLegacyGalleryMedia || showLegacyPromoVideo || showLegacyDocuments;

  const instructorObject = trainingRecord.instructor && typeof trainingRecord.instructor === "object" && !Array.isArray(trainingRecord.instructor)
    ? trainingRecord.instructor as Record<string, unknown>
    : null;
  const coreDetailItems: ReadonlyArray<{ key: string; label: string; value: string }> = [
    { key: "category", label: "Category", value: displayValue(training.category) },
    { key: "tax_class", label: "Tax Class", value: training.tax_class || "N/A" },
    { key: "subcategory", label: "Subcategory", value: displayValue(training.subcategory) },
    { key: "delivery_mode", label: "Delivery mode", value: training.delivery_mode ? humanizeLabel(training.delivery_mode) : "Not provided" },
    { key: "price", label: "Price", value: isFreeTraining ? "Free" : formatTrainingPrice(training.price, training.currency) },
    { key: "promo_price", label: "Promo price", value: promoPrice === null || promoPrice === undefined || promoPrice === "" ? "Not provided" : formatTrainingPrice(String(promoPrice), training.currency) },
    { key: "coupon_code", label: "Coupon code", value: typeof couponCode === "string" || typeof couponCode === "number" ? displayValue(couponCode) : "Not provided" },
    { key: "capacity", label: "Capacity", value: displayValue(training.capacity) },
    { key: "enrolled_count", label: "Enrolled", value: displayValue(String(trainingRecord.enrolled_count ?? "—")) },
    { key: "instructor_name", label: "Instructor name", value: displayValue(trainingRecord.instructor_name as string) },
    { key: "instructor_bio", label: "Instructor bio", value: displayValue(trainingRecord.instructor_bio as string) },
    { key: "venue", label: "Venue", value: displayValue(trainingRecord.venue as string) },
    { key: "address", label: "Address", value: displayValue(trainingRecord.address as string) },
    { key: "meeting_link", label: "Meeting link", value: resolvedMeetingLink ?? "Not provided" },
    { key: "delivery_instructions", label: "Delivery instructions", value: displayValue(trainingRecord.delivery_instructions as string) },
    { key: "start_date", label: "Start", value: formatTrainingScheduleDateTime(scheduleStartDate, scheduleStartTime) },
    { key: "end_date", label: "End", value: formatTrainingScheduleDateTime(scheduleEndDate, scheduleEndTime) },
    { key: "learning_objectives", label: "Learning objectives", value: formatLearningObjectives(trainingRecord.learning_objectives) },
    { key: "recurring", label: "Recurring", value: displayValue(trainingRecord.recurring as string) },
    { key: "meeting_provider", label: "Meeting provider", value: displayValue(trainingRecord.meeting_provider as string) },
    { key: "subtitle", label: "Subtitle", value: displayValue(trainingRecord.subtitle as string) },
    { key: "instructor_role", label: "Instructor role", value: displayValue(trainingRecord.instructor_role as string) || displayValue(instructorObject?.role as string) },
    { key: "instructor_photo", label: "Instructor photo", value: displayValue(trainingRecord.instructor_photo as string) },
    { key: "instructor_credentials", label: "Instructor credentials", value: displayValue(trainingRecord.instructor_credentials as string) },
    { key: "faqs", label: "FAQs", value: Array.isArray(trainingRecord.faqs) ? `${trainingRecord.faqs.length} questions` : displayValue(trainingRecord.faqs as string) },
    { key: "target_audience", label: "Target audience", value: displayValue(trainingRecord.target_audience as string) },
    { key: "discussions", label: "Discussions", value: Array.isArray(trainingRecord.discussions) ? `${trainingRecord.discussions.length} threads` : displayValue(trainingRecord.discussions as string) },
    { key: "announcements", label: "Announcements", value: Array.isArray(trainingRecord.announcements) ? `${trainingRecord.announcements.length} items` : displayValue(trainingRecord.announcements as string) },
    { key: "duration", label: "Duration", value: displayValue(trainingRecord.duration as string) },
    { key: "time_zone", label: "Time zone", value: displayValue(trainingRecord.time_zone as string) },
    { key: "enrolment_start", label: "Enrolment opens", value: formatTrainingDateTimeValue(getScheduleValue("enrolment_start"), "Not provided") },
    { key: "enrolment_end", label: "Enrolment closes", value: formatTrainingDateTimeValue(getScheduleValue("enrolment_end"), "Not provided") },
    { key: "created_at", label: "Created", value: formatTrainingDate(training.created_at) },
    { key: "updated_at", label: "Updated", value: formatTrainingDate(training.updated_at) },
  ];
  const visibleCoreDetailItems = coreDetailItems.filter((item) => !isConfiguredDetailField(item.key));
  const visibleCustomSections = customSections
    .map((section) => ({
      ...section,
      fields: section.fields.filter((field) => {
        const keys = [field.id, field.label].map((value) => normalizeTrainingConfiguredKey(value));
        return !keys.some((key) => Boolean(key) && renderedConfiguredKeys.has(key));
      }),
    }))
    .filter((section) => section.fields.length > 0);
  const visibleCustomDisplaySections = visibleCustomSections.map((section) => ({
    id: section.id,
    title: section.title,
    fields: section.fields.map((field) => ({
      id: field.id,
      label: field.label,
      value: field.value,
      kind: toTrainingDisplayValueKind(field.type),
      aliases: [],
    })),
  }));

  return (
    <div className="w-full">
      <a href="/admin/trainings" className="mb-4 inline-flex h-10 items-center justify-center rounded-full border border-[#d7e5df] bg-white px-5 text-sm font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">
        ← Back to Trainings
      </a>
      {searchParams.get("notice") === "approval-submitted" ? <p role="status" className="mb-4 rounded-xl border border-[#bce8d1] bg-[#effaf4] px-4 py-3 text-sm font-semibold text-[#167550]">Training changes submitted for Super Admin approval.</p> : null}
      {primaryImageUrl ? (
        <div className="relative overflow-hidden rounded-2xl border border-[#e1ebe6] shadow-sm">
          <img alt={training.title} className="h-56 w-full object-cover sm:h-64" src={primaryImageUrl} onError={(event) => { (event.currentTarget as HTMLImageElement).style.display = "none" }} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/80">{training.category || "TRAINING"}</p>
            <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">{training.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className={`inline-block rounded-full px-3 py-1 text-[11px] font-bold ${getTrainingStatusBadgeClass(training.status)}`}>{getTrainingStatusLabel(training.status)}</span>
              {typeof training.subcategory === "string" && training.subcategory ? <span className="text-xs text-white/70">{training.subcategory}</span> : null}
              {typeof training.delivery_mode === "string" && training.delivery_mode ? <span className="text-xs text-white/70">{humanizeLabel(training.delivery_mode)}</span> : null}
            </div>
            {hasSchedule ? <p className="mt-3 text-sm font-semibold text-white/90">{scheduleLabel}</p> : null}
          </div>
          {managementActions ? (
            <div className="absolute top-4 right-4">
              <TrainingActionsMenu training={training} onDeleteSuccess={() => router.replace("/admin/trainings")} />
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm sm:flex sm:items-start sm:justify-between sm:gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#7f9d94]">{training.category || "TRAINING"}</p>
            <h2 className="mt-1 text-2xl font-bold text-[#06201c] sm:text-3xl">{training.title}</h2>
            <span className={`mt-2 inline-block rounded-full px-3 py-1 text-[11px] font-bold ${getTrainingStatusBadgeClass(training.status)}`}>{getTrainingStatusLabel(training.status)}</span>
            {hasSchedule ? <p className="mt-2 text-sm font-semibold text-[#52736a]">{scheduleLabel}</p> : null}
          </div>
          {managementActions ? <TrainingActionsMenu training={training} onDeleteSuccess={() => router.replace("/admin/trainings")} /> : null}
        </div>
      )}

      {(training.status === "rejected" || training.status === "needs_revision") ? <AdminNoteBanner trainingId={trainingId} status={training.status} /> : null}

      {managementActions ? (
        <ParticipantToolbar
          trainingId={trainingId}
          status={training.status}
          trainingMeetingLink={resolvedMeetingLink}
        />
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2 border-b border-[#e1ebe6] overflow-x-auto scrollbar-thin">
        {trainingDetailsTabs.filter((t) => t.id !== "blogs" || trainingBlogsActive).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap rounded-t-xl px-4 py-2.5 text-sm font-bold transition ${activeTab === tab.id ? "border-b-2 border-[#1f6a58] bg-[#f0faf5] text-[#1f6a58]" : "text-[#52736a] hover:bg-[#f9fcfa] hover:text-[#1f6a58]"}`}
            aria-selected={activeTab === tab.id}
            role="tab"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "details" ? (
        <div className={`mt-6 grid gap-6 ${legacySessions.length > 0 ? "lg:grid-cols-[1fr_320px]" : "grid-cols-1"}`}>
          <section className="rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm">
            <h3 className="text-lg font-bold text-[#06201c]">Details</h3>
            {configuredDetailSections.length > 0 ? (
              <div className="mt-4">
                <TrainingConfiguredValueView sections={configuredDetailSections} />
              </div>
            ) : null}
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {visibleCoreDetailItems.map((item, index) => item.key === "meeting_link"
                ? <DetailLinkItem key={`${item.key}-${index}`} label={item.label} value={resolvedMeetingLink} />
                : <DetailItem key={`${item.key}-${index}`} label={item.label} value={item.value} />)}
            </div>
            {hasLegacyMedia ? (
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <DetailGroupHeading>Images, Videos & Documents</DetailGroupHeading>
                {showLegacyGalleryMedia ? (
                  <div className="training-detail-item sm:col-span-2">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Gallery Images</p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      {galleryMediaItems.map((item) => (
                        <TrainingImageThumbnail
                          key={item.id}
                          url={item.url}
                          alt={item.label}
                          onPreview={() => setActiveDetailMedia({ type: "image", url: item.url, title: item.label })}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}
                {showLegacyPromoVideo ? (
                  <div className="training-detail-item sm:col-span-2">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Promotional Video</p>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      {promoVideoItems.map((item) => (
                        <div key={item.id} className="min-w-0 rounded-xl border border-[#d7e5df] bg-[#edf3f0] p-2">
                          <p className="px-1 pb-2 text-xs font-bold text-[#06201c]">{item.label}</p>
                          <TrainingVideoInlinePlayer
                            url={item.url}
                            title={item.label}
                            onExpand={() => setActiveDetailMedia({ type: "video", url: item.url, title: item.label })}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                {showLegacyDocuments ? (
                  <div className="training-detail-item sm:col-span-2">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Documents & Course Notes</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {documentItems.map((item) => (
                        <a
                          key={item.id}
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                          className="inline-flex max-w-full items-center gap-2 rounded-xl border border-[#cfe0d8] bg-[#edf3f0] px-4 py-2 text-xs font-bold text-[#1f6a58] transition hover:bg-white hover:shadow-xs"
                        >
                          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <span className="max-w-[220px] truncate">{item.label}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
            {visibleCustomDisplaySections.length > 0 ? (
              <div className="mt-4">
                <TrainingConfiguredValueView sections={visibleCustomDisplaySections} />
              </div>
            ) : null}
            {!isConfiguredDetailField("description") && training.description?.trim() ? (
              <div className="mt-6">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Description</p>
                <p className="mt-2 text-sm leading-6 text-[#52736a]">{training.description}</p>
              </div>
            ) : null}
            {!isConfiguredDetailField("tags") && Array.isArray(training.tags) && training.tags.length > 0 ? (
              <div className="mt-6">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">Tags</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {training.tags
                    .filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0)
                    .map((tag) => tag.trim())
                    .map((tag, index) => (
                      <span key={`${index}-${tag}`} className="rounded-full bg-[#e8f6ee] px-3 py-1 text-xs font-bold text-[#1f6a58]">{tag}</span>
                    ))}
                </div>
              </div>
            ) : null}
            {!isConfiguredDetailField("faqs") && faqsList.length > 0 ? (
              <div className="mt-6">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">FAQs</p>
                <div className="mt-2 space-y-2">
                  {faqsList.map((faq, i) => {
                    const q = typeof faq.question === "string" ? faq.question : typeof faq.q === "string" ? faq.q : "";
                    const a = typeof faq.answer === "string" ? faq.answer : typeof faq.a === "string" ? faq.a : "";
                    return (
                      <div key={i} className="rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] px-4 py-3">
                        <p className="text-sm font-bold text-[#06201c]">{q || `Question ${i + 1}`}</p>
                        {a ? <p className="mt-1 text-sm text-[#52736a]">{a}</p> : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
            <TrainingMediaModal media={activeDetailMedia} onClose={closeDetailMedia} />          </section>
          {legacySessions.length > 0 ? <aside className="space-y-5">
            {legacySessions.length > 0 ? (
              <section className="rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm">
                <h3 className="text-lg font-bold text-[#06201c]">Sessions</h3>
                <p className="mt-1 text-xs text-[#7f9d94]">Legacy sessions carried through edits — never modified here.</p>
                <ul className="mt-3 space-y-2">
                  {legacySessions.map((session, i) => {
                    const title = typeof session.title === "string" ? session.title : typeof session.name === "string" ? session.name : `Session ${i + 1}`;
                    const when = typeof session.scheduled_at === "string" ? session.scheduled_at : typeof session.start_date === "string" ? session.start_date : typeof session.date === "string" ? session.date : null;
                    return (
                      <li key={typeof session.id === "string" ? session.id : i} className="rounded-xl border border-[#e1ebe6] bg-[#f9fcfa] px-4 py-2">
                        <p className="text-sm font-bold text-[#06201c]">{title}</p>
                        {when ? <p className="text-xs text-[#7f9d94]">{formatTrainingDateTime(when)}</p> : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}
          </aside> : null}
        </div>
      ) : null}

      {activeTab === "content" ? <TrainingContentTab trainingId={trainingId} /> : null}
      {activeTab === "sections" ? <div className="mt-6"><TrainingSectionsTab trainingId={trainingId} trainingDeliveryMode={training.delivery_mode ?? ""} trainingStatus={training.status ?? "draft"} trainingLessonDefaults={trainingLessonDefaults} canManage={managementActions} /></div> : null}
      {activeTab === "enrolments" ? <div className="mt-6"><TrainingEnrolmentsTab trainingId={trainingId} /></div> : null}
      {activeTab === "attendance" ? <div className="mt-6"><TrainingAttendanceTab trainingId={trainingId} /></div> : null}
      {activeTab === "assessments" ? <div className="mt-6"><TrainingAssessmentsTab trainingId={trainingId} /></div> : null}
      {activeTab === "reviews" ? <div className="mt-6"><TrainingReviewsTab trainingId={trainingId} reviewId={notificationReviewId} openAuditOnLoad={openReviewAudit} initialStatus={(() => {
        const rawStatus = searchParams.get("status");
        return rawStatus && TRAINING_REVIEW_STATUS_OPTIONS.includes(rawStatus as TrainingReviewStatusFilter) ? (rawStatus as TrainingReviewStatusFilter) : null;
      })()} /></div> : null}
      {activeTab === "live" ? <div className="mt-6"><TrainingLiveTab trainingId={trainingId} discussionId={discussionId} /></div> : null}
      {activeTab === "dashboards" ? <div className="mt-6"><TrainingDashboardsTab trainingId={trainingId} /></div> : null}
      {activeTab === "blogs" && trainingBlogsActive ? <ContextualModuleBlogsTab module="trainings" entityId={trainingId} entityTitle={training.title ?? "Training"} entityCategory={training.category || (trainingRecord.category as string) || (trainingRecord.category_name as string) || null} readOnly={!managementActions} /> : null}
    </div>
  );
}

function TrainingDashboardsTab({ trainingId }: { trainingId: string }) {
  const participantQuery = useQuery({ queryKey: ["trainings", trainingId, "dashboard", "participant"], queryFn: () => getTrainingParticipantDashboard(trainingId), enabled: Boolean(trainingId), retry: false });
  const providerQuery = useQuery({ queryKey: ["trainings", trainingId, "dashboard", "provider"], queryFn: () => getTrainingProviderDashboard(trainingId), enabled: Boolean(trainingId), retry: false });
  return (
    <div className="grid gap-5">
      {participantQuery.isLoading ? <p className="text-sm text-[#52736a]">Loading...</p> : participantQuery.isError ? <p className="text-sm text-[#52736a]">Participant dashboard will be available once the training has active participants.</p> : participantQuery.data ? <ParticipantDashboardCard dashboard={participantQuery.data} trainingId={trainingId} /> : null}
      {providerQuery.isLoading ? <p className="text-sm text-[#52736a]">Loading...</p> : providerQuery.isError ? <p className="text-sm text-[#52736a]">Provider dashboard will be available once the training has active participants.</p> : providerQuery.data ? <ProviderDashboardCard dashboard={providerQuery.data} /> : null}
    </div>
  );
}
