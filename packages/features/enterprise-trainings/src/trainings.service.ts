/**
 * Typed contracts + API client for the Trainings domain.
 *
 * Mirrors the OpenAPI spec at https://chat.wisdomtooth.tech/api/docs
 * (Classifieds Marketplace Platform API — /api/v1/trainings).
 * Types and runtime validation live next to the fetch calls, matching the
 * enterprise-events module convention (single self-contained service file).
 */

import { authenticatedFetch, refreshAuthSessionSingleFlight } from "@ihp/auth";
import { deepNormalizeMediaUrls, normalizeMediaOrigin } from "@ihp/shared";
import type { TrainingStatus, TrainingStatusUpdatePayload } from "./training-status";
import { toTrainingUploadPercent } from "./training-upload-progress";
import {
  parseManagedTrainingReviews,
  parseTrainingReviews,
} from "./training-reviews.service";
import type {
  EnterpriseTrainingReviewsParams,
  ReviewModerationStatus,
  ReviewsManageResponse,
  TrainingReview,
  TrainingReviewAuditEntry,
  TrainingStarRating,
} from "./training-reviews.types";

export type { EnterpriseTrainingReviewsParams, ReviewModerationStatus, ReviewsManageResponse, TrainingReview, TrainingReviewAuditEntry, TrainingRatingSummary, TrainingStarRating } from "./training-reviews.types";

const fetch = authenticatedFetch;

/** Pagination metadata returned with every list response. */
export interface TrainingPagination {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

/** Lightweight training row returned in paginated lists. */
export interface TrainingListItem {
  id: string;
  tenant_id: string | null;
  enterprise_id: string;
  enterprise_name?: string | null;
  location_id: string | null;
  primary_image?: string | null;
  title: string;
  description: string | null;
  category: string;
  subcategory: string | null;
  tags: unknown[] | null;
  instructor_id: string | null;
  instructor_name?: string | null;
  instructor_bio?: string | null;
  delivery_mode: string | null;
  course_type: string | null;
  capacity: string | null;
  enrolled_count?: number | null;
  available_slots?: number | null;
  average_rating?: number | null;
  reviews_count?: number | null;
  price: string | null;
  currency: string | null;
  tax_class?: string | null;
  status: TrainingStatus;
  is_deleted: boolean | null;
  created_at: string | null;
  updated_at: string | null;
  start_date?: string | null;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  enrolment_start?: string | null;
  enrolment_end?: string | null;
  time_zone?: string | null;
  venue?: string | null;
  address?: string | null;
  meeting_link?: string | null;
  delivery_instructions?: string | null;
  learning_objectives?: string | string[] | null;
  documents?: unknown[] | null;
  requirements?: string | null;
  sections: unknown[] | null;
  assessments: unknown[] | null;
  sessions?: unknown[] | null;
}

/** Instructor nested object `instructor: {id,name,bio,role}`. */
export interface TrainingInstructor {
  id?: string | null;
  name?: string | null;
  bio?: string | null;
  role?: string | null;
}
/** Instructor note `instructor_notes[]`. */
export interface TrainingInstructorNote {
  id?: string | null;
  title?: string | null;
  url?: string | null;
  name?: string | null;
}
/** Typed document `documents[]: {id,name,type,size,url,visibility,downloadable}`. */
export interface TrainingDocument {
  id?: string | null;
  title?: string | null;
  name?: string | null;
  type?: string | null;
  size?: number | null;
  url?: string | null;
  visibility?: string | null;
  downloadable?: boolean | null;
}
/** FAQ entry `faqs[]`. */
export interface TrainingFaq {
  question?: string | null;
  answer?: string | null;
  q?: string | null;
  a?: string | null;
}
/** Lesson topic. */
export interface TrainingLessonTopic {
  id?: string | null;
  title?: string | null;
}
/** Lesson `sections[].lessons[]` with meeting/join/download extensions. */
export interface TrainingLesson {
  id?: string | null;
  type?: string | null;
  title?: string | null;
  duration?: number | string | null;
  is_preview?: boolean | null;
  is_downloadable?: boolean | null;
  file_size?: number | null;
  meeting_link?: string | null;
  join_url?: string | null;
  assessment_id?: string | null;
  topics?: TrainingLessonTopic[] | null;
  [key: string]: unknown;
}
/** Section `sections[]`. */
export interface TrainingSection {
  id?: string | null;
  type?: string | null;
  order?: number | null;
  title?: string | null;
  schedule?: string | null;
  instructor_id?: string | null;
  meeting_link?: string | null;
  join_url?: string | null;
  assessment_id?: string | null;
  lessons?: TrainingLesson[] | null;
  [key: string]: unknown;
}

/** Full training detail — same as list item plus `enterprise_name` and missing schema gaps. */
export interface TrainingDetail extends TrainingListItem {
  enterprise_name: string | null;
  promotional_video?: string | null;
  gallery_images?: string[] | null;
  prerequisites?: string | null;
  // --- Missing fields & schema gaps (GET /api/v1/trainings/{id}) ---
  form_configuration_version_id?: string | null;
  custom_values?: TrainingCustomValueRequestEntry[] | Record<string, unknown> | null;
  recurring?: string | boolean | Record<string, unknown> | null;
  schedule_exceptions?: unknown[] | null;
  access_information?: string | null;
  meeting_provider?: string | null;
  waitlist_count?: number | null;
  instructor?: TrainingInstructor | null;
  instructor_notes?: TrainingInstructorNote[] | null;
  notes_pdf_url?: string | null;
  reviews?: TrainingReview[] | null;
  review_count?: number | null;
  reviews_count?: number | null;
  difficulty_level?: string | null;
  offline_enabled?: boolean | null;
  offline_access_enabled?: boolean | null;
  session_mode?: string | null;
  check_in?: boolean | null;
  pass_code?: string | null;
  qr_payload?: string | null;
  discussions?: unknown[] | null;
  announcements?: unknown[] | null;
  moderation_history?: unknown[] | null;
  target_audience?: string | null;
  // alias for legacy level/offline fields
  // documents already typed above; keep override
  documents?: TrainingDocument[] | null;
  instructor_notes_typed?: TrainingInstructorNote[] | null;
  // typed sections override
  sections_typed?: TrainingSection[] | null;
  sessions?: unknown[] | null;
  // --- Phase 1 learner-facing depth ---
  subtitle?: string | null;
  faqs?: TrainingFaq[] | null;
  instructor_photo?: string | null;
  instructor_credentials?: string | null;
  badges?: string[] | null;
}

/** `TrainingResponse` (create/update return) — alias of detail without enterprise_name. */
export type Training = TrainingDetail;

/** Paginated list response. */
export interface TrainingPaginatedResponse {
  items: TrainingListItem[];
  pagination: TrainingPagination;
}

/** Supported query parameters for `GET /api/v1/trainings/`. */
export interface TrainingListParams {
  search?: string;
  category?: string;
  provider?: string;
  tenant_id?: string;
  enterprise_id?: string;
  location_id?: string;
  status?: string;
  delivery_mode?: string;
  min_price?: string;
  max_price?: string;
  duration?: string;
  level?: string;
  language?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

/** Search endpoint params (`GET /api/v1/search/trainings`). */
export interface TrainingSearchParams {
  query?: string;
  tenant_id?: string;
  enterprise_id?: string;
  category?: string;
  level?: string;
  language?: string;
  page?: number;
  page_size?: number;
}

/** Custom value entry accepted by Training create/update endpoints. */
export interface TrainingCustomValueRequestEntry {
  field_id: string;
  value: unknown;
}

/** Payload for `POST /api/v1/trainings/`. */
export interface CreateTrainingPayload {
  tenant_id?: string | null;
  enterprise_id: string;
  location_id?: string | null;
  title: string;
  description?: string | null;
  category: string;
  subcategory?: string | null;
  tags?: string[] | null;
  instructor_id?: string | null;
  instructor_name?: string | null;
  instructor_bio?: string | null;
  requirements?: string | null;
  prerequisites?: string | null;
  learning_objectives?: string[] | null;
  primary_image?: string | null;
  gallery_images?: unknown[] | null;
  promotional_video?: string | null;
  documents?: unknown[] | null;
  delivery_mode?: string | null;
  course_type?: string | null;
  duration?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  venue?: string | null;
  address?: string | null;
  meeting_link?: string | null;
  delivery_instructions?: string | null;
  enrolment_start?: string | null;
  enrolment_end?: string | null;
  time_zone?: string | null;
  capacity?: string | null;
  price?: string | null;
  currency?: string | null;
  tax_class?: string | null;
  promo_price?: string | null;
  coupon_code?: string | null;
  requires_approval?: boolean;
  access_duration_days?: string | null;
  access_expiry_type?: string | null;
  access_expiry_days?: string | null;
  level?: string | null;
  language?: string | null;
  status?: string;
  form_configuration_version_id?: string | null;
  custom_values?: TrainingCustomValueRequestEntry[] | Record<string, unknown> | null;
  // --- Missing schema gaps wired for POST/PUT ---
  recurring?: string | boolean | Record<string, unknown> | null;
  schedule_exceptions?: unknown[] | null;
  meeting_provider?: string | null;
  waitlist_count?: number | null;
  instructor?: TrainingInstructor | null;
  instructor_notes?: TrainingInstructorNote[] | null;
  notes_pdf_url?: string | null;
  reviews?: TrainingReview[] | null;
  target_audience?: string | null;
  difficulty_level?: string | null;
  offline_enabled?: boolean | null;
  offline_access_enabled?: boolean | null;
  session_mode?: string | null;
  check_in?: boolean | null;
  pass_code?: string | null;
  qr_payload?: string | null;
  discussions?: unknown[] | null;
  announcements?: unknown[] | null;
  moderation_history?: unknown[] | null;
  // Lesson/section/document extensions (also via dedicated section/lesson endpoints)
  sections?: TrainingSection[] | null;
  documents_typed?: TrainingDocument[] | null;
  sessions?: unknown[] | null;
  // --- Phase 1 learner-facing depth ---
  subtitle?: string | null;
  faqs?: TrainingFaq[] | null;
  instructor_photo?: string | null;
  instructor_credentials?: string | null;
  badges?: string[] | null;
  // semantic aliases still sent as level/offline for backward compat
}

/** Payload for `PUT /api/v1/trainings/{id}` — all fields optional partial. */
export type UpdateTrainingPayload = Partial<CreateTrainingPayload>;

/** Payload for `PATCH /api/v1/trainings/{id}/status`. */
// ---- Sections / Lessons ----

/** Payload for `POST /api/v1/trainings/{id}/sections`. */
export interface CreateTrainingSectionPayload {
  title: string;
  type?: "session" | "video" | "hybrid" | "live" | "venue" | string | null;
  description?: string | null;
  order?: number | null;
  scheduled_at?: string | null;
  meeting_type?: "google_meet" | "zoom" | "teams" | "webex" | "other" | string | null;
  meeting_link?: string | null;
  join_url?: string | null;
  venue_name?: string | null;
  venue_address?: string | null;
  pass_code?: string | null;
  check_in_window?: string | null;
  assessment_id?: string | null;
  [key: string]: unknown;
}

/** Payload for `PUT /api/v1/trainings/{id}/sections/{section_id}`. */
export type UpdateTrainingSectionPayload = Partial<CreateTrainingSectionPayload>;

/** Payload for `POST /api/v1/trainings/{id}/sections/{section_id}/lessons`. */
export type TrainingLessonType = "text" | "video" | "youtube" | "audio" | "webpage" | "pdf" | "live" | "presentation" | "worksheet" | "document" | "venue" | "quiz" | "exam";

export interface CreateTrainingLessonPayload {
  title: string;
  description?: string | null;
  content?: string | null;
  content_url?: string | null;
  type?: TrainingLessonType | string | null;
  duration?: number | string | null;
  order?: number | null;
  is_preview?: boolean | null;
  is_downloadable?: boolean | null;
  is_draft?: boolean | null;
  is_mandatory?: boolean | null;
  file_size?: string | number | null;
  meeting_link?: string | null;
  meeting_provider?: "zoom" | "google_meet" | "teams" | "other" | null;
  auto_generate?: boolean;
  join_meta?: string | null;
  thumbnail_url?: string | null;
  venue?: string | null;
  address?: string | null;
  pass_code?: string | null;
  check_in_window?: string | null;
  assessment_id?: string | null;
  completion_rule?: string | null;
  prerequisites?: string[] | null;
  release_rule?: Record<string, unknown> | string | null;
  instructor_id?: string | null;
  videos?: string[] | null;
  documents?: Array<Record<string, unknown>> | null;
  notes?: string[] | null;
  [key: string]: unknown;
}

export interface EbookDocumentPayload { ebook: Record<string, unknown>; base_version: number; }

async function readApiDetail(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.clone().json();
    return isRecord(body) && typeof body.detail === "string" ? body.detail : null;
  } catch {
    return null;
  }
}

/**
 * Refreshes a stale WebAuth session once when the API reports the exact tenant
 * mismatch caused by an outdated tenant claim. A 403 is a rejection, so the
 * request has not mutated state and can be replayed safely after refresh.
 */
async function fetchWithTenantSessionRefresh(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await authenticatedFetch(input, init);
  if (response.status !== 403 || (await readApiDetail(response)) !== "Not authorized for this tenant") {
    return response;
  }

  try {
    await refreshAuthSessionSingleFlight();
  } catch {
    return response;
  }

  return authenticatedFetch(input, init);
}

export async function getTrainingEbook(trainingId: string, sectionId: string, lessonId: string, includeDrafts = false): Promise<unknown> {
  const query = includeDrafts ? "?include_drafts=true" : "";
  const res = await fetchWithTenantSessionRefresh(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/ebook${query}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load the eBook");
  return deepNormalizeMediaUrls(unwrapApiData((await res.json()) as unknown));
}

export async function saveTrainingEbook(trainingId: string, sectionId: string, lessonId: string, payload: EbookDocumentPayload): Promise<unknown> {
  const res = await fetchWithTenantSessionRefresh(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/ebook`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(deepNormalizeMediaUrls(payload)) });
  if (!res.ok) throw await createTrainingsApiError(res, "save the eBook");
  return deepNormalizeMediaUrls(unwrapApiData((await res.json()) as unknown));
}

export async function validateTrainingEbook(trainingId: string, sectionId: string, lessonId: string): Promise<unknown> {
  const res = await fetchWithTenantSessionRefresh(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/ebook/validate`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "validate the eBook");
  return unwrapApiData((await res.json()) as unknown);
}

export async function submitTrainingEbookForApproval(trainingId: string, sectionId: string, lessonId: string, baseVersion?: number): Promise<unknown> {
  const res = await fetchWithTenantSessionRefresh(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/ebook/submit`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(typeof baseVersion === "number" ? { base_version: baseVersion } : {}) });
  if (!res.ok) throw await createTrainingsApiError(res, "submit the eBook for approval");
  return unwrapApiData((await res.json().catch(() => null)) as unknown);
}

export async function publishTrainingEbook(trainingId: string, sectionId: string, lessonId: string): Promise<unknown> {
  const res = await fetchWithTenantSessionRefresh(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/ebook/publish`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "publish the approved eBook");
  return unwrapApiData((await res.json().catch(() => null)) as unknown);
}

export async function withdrawTrainingEbookSubmission(trainingId: string, sectionId: string, lessonId: string): Promise<unknown> {
  const res = await fetchWithTenantSessionRefresh(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/ebook/withdraw`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "withdraw the eBook submission");
  return unwrapApiData((await res.json().catch(() => null)) as unknown);
}

export async function reorderTrainingEbookPages(trainingId: string, sectionId: string, lessonId: string, pageIds: string[]): Promise<unknown> {
  const res = await fetchWithTenantSessionRefresh(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/ebook/pages/reorder`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ page_ids: pageIds }) });
  if (!res.ok) throw await createTrainingsApiError(res, "reorder eBook pages");
  return unwrapApiData((await res.json().catch(() => null)) as unknown);
}

export async function getMobileTrainingEbook(trainingId: string, lessonId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/lessons/${encodeURIComponent(lessonId)}/ebook`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load the learner eBook");
  return unwrapApiData((await res.json()) as unknown);
}

export async function getTrainingEbookProgress(trainingId: string, lessonId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/lessons/${encodeURIComponent(lessonId)}/ebook/progress`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load eBook progress");
  return unwrapApiData((await res.json()) as unknown);
}

export async function saveTrainingEbookProgress(trainingId: string, lessonId: string, payload: Record<string, unknown>): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/lessons/${encodeURIComponent(lessonId)}/ebook/progress`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok) throw await createTrainingsApiError(res, "save eBook progress");
  return unwrapApiData((await res.json()) as unknown);
}

export async function listTrainingEbookBookmarks(trainingId: string, lessonId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/lessons/${encodeURIComponent(lessonId)}/ebook/bookmarks`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load eBook bookmarks");
  return unwrapApiData((await res.json()) as unknown);
}

export async function createTrainingEbookBookmark(trainingId: string, lessonId: string, payload: Record<string, unknown>): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/lessons/${encodeURIComponent(lessonId)}/ebook/bookmarks`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok) throw await createTrainingsApiError(res, "create eBook bookmark");
  return unwrapApiData((await res.json()) as unknown);
}

export async function deleteTrainingEbookBookmark(trainingId: string, lessonId: string, bookmarkId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/lessons/${encodeURIComponent(lessonId)}/ebook/bookmarks/${encodeURIComponent(bookmarkId)}`, { method: "DELETE", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "delete eBook bookmark");
  return (await res.json().catch(() => null)) as unknown;
}

export async function getAdminTrainingEbook(trainingId: string, sectionId: string, lessonId: string): Promise<unknown> {
  const res = await fetch(`/api/v1/admin/trainings/${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/ebook?include_drafts=true`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load the admin eBook review");
  return unwrapApiData((await res.json()) as unknown);
}

/** Payload for `PUT /api/v1/trainings/{id}/sections/{sid}/lessons/{lid}`. */
export type UpdateTrainingLessonPayload = Partial<CreateTrainingLessonPayload>;

/** Payload for `POST /api/v1/trainings/{id}/sections/reorder` and lesson reorder endpoints. */
export interface ReorderPayload {
  order: string[];
}

// ---- Assessments / Assignments ----

/** Payload for `POST /api/v1/trainings/{id}/assessments`. */
export interface CreateTrainingAssessmentPayload {
  title: string;
  description?: string | null;
  instructions?: string | null;
  type?: string | null;
  level?: "pre_course" | "module" | "final" | "feedback" | null;
  module_id?: string | null;
  pass_percent?: number | null;
  passing_score?: number | null;
  time_limit_minutes?: number | null;
  attempts_allowed?: number | null;
  max_attempts?: number | null;
  randomise?: boolean;
  publication?: "immediate" | "scheduled";
  publish_at?: string | null;
  is_published?: boolean;
  section_id?: string | null;
  lesson_id?: string | null;
  [key: string]: unknown;
}

/** Payload for `POST /api/v1/trainings/{id}/assessments/{aid}/questions`. */
export interface CreateAssessmentQuestionPayload {
  question_text: string;
  question_type?: string | null;
  options?: string[] | null;
  correct_answer?: string | null;
  points?: number | null;
  explanation?: string | null;
  reusable?: boolean | null;
  [key: string]: unknown;
}

/** Payload for `POST /api/v1/trainings/{id}/assessments/{aid}/submit`. */
export interface SubmitAssessmentPayload {
  answers: Array<{ question_id: string; answer: unknown }>;
  started_at?: string | null;
  [key: string]: unknown;
}

export interface AssessmentSubmissionListItem {
  id: string;
  attempt_id: string | null;
  participant_name: string | null;
  participant_email: string | null;
  attempt_number: number | null;
  status: "pending" | "evaluated";
  needs_manual: boolean;
  score: number | null;
  total_points: number | null;
  score_percent: number | null;
  passed: boolean | null;
  submitted_at: string | null;
  is_legacy: boolean;
}

export interface AssessmentSubmissionsResponse {
  assessment_id: string | null;
  assessment_title: string | null;
  items: AssessmentSubmissionListItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  status_counts: { all: number; pending: number; evaluated: number };
}

export interface AssessmentSubmissionsParams {
  page?: number;
  page_size?: number;
  status?: "pending" | "evaluated" | "all";
  search?: string;
  from_date?: string;
  to_date?: string;
  order?: "newest" | "oldest";
}

/** One answer returned by the assessment submission review endpoint. */
export interface AssessmentSubmissionAnswer {
  question_id: string | null;
  question_text: string;
  question_type: string | null;
  given: unknown;
  correct: unknown;
  explanation: string | null;
  points: number | null;
  points_awarded: number | null;
  needs_manual: boolean;
}

/** Normalized result returned when an admin opens one learner attempt. */
export interface AssessmentSubmissionReview {
  submission_id: string | null;
  attempt_id: string | null;
  assessment_id: string | null;
  status: "pending" | "evaluated" | null;
  auto_score: number | null;
  final_score: number | null;
  score: number | null;
  total_points: number | null;
  score_percent: number | null;
  passed: boolean | null;
  feedback: string | null;
  review: AssessmentSubmissionAnswer[];
}

/** Result returned after an admin grades an assessment attempt. */
export interface GradeAssessmentSubmissionResponse {
  submission_id: string | null;
  status: "pending" | "evaluated" | null;
  final_score: number | null;
  total_points: number | null;
  score_percent: number | null;
  passed: boolean | null;
  feedback: string | null;
}

/** Payload for `POST /api/v1/trainings/{id}/assignments`. */
export interface CreateTrainingAssignmentPayload {
  title: string;
  description?: string | null;
  due_date?: string | null;
  max_score?: number | null;
  [key: string]: unknown;
}

/** Payload for `POST /api/v1/trainings/{id}/assignments/{aid}/submit`. */
export interface SubmitAssignmentPayload {
  content?: string | null;
  file_url?: string | null;
  [key: string]: unknown;
}

/** Payload for `POST .../grade`. */
export interface GradeSubmissionPayload {
  score: number;
  feedback?: string | null;
  [key: string]: unknown;
}

// ---- Enrol / Orders / Waitlist ----

/** Enrolment row — permissive shape (backend may vary). */
export type TrainingEnrolment = Record<string, unknown> & { id: string };

/** Order row. */
export type TrainingOrder = Record<string, unknown> & { id: string };

/** Waitlist entry. */
export type TrainingWaitlistEntry = Record<string, unknown> & { id: string };

// ---- Live sessions / Progress / Social ----

/** Payload for `POST /api/v1/trainings/{id}/live-sessions`. */
export interface CreateLiveSessionPayload {
  title: string;
  description?: string | null;
  scheduled_at: string;
  duration_minutes: number;
  meeting_link: string;
  meeting_provider?: string;
}

/** Payload for `POST /api/v1/trainings/{id}/progress/complete-lesson`. */
export interface CompleteLessonPayload {
  lesson_id: string;
  section_id?: string | null;
}

/** Payload for `POST /api/v1/trainings/{id}/announcements`. */
export interface CreateTrainingAnnouncementPayload {
  title?: string | null;
  message: string;
  recipient_type?: "all" | "registered" | "specific";
  channels?: Array<"in_app" | "push" | "email" | "sms">;
  [key: string]: unknown;
}

/** Payload for `POST|GET /api/v1/trainings/{id}/discussions`. */
export interface CreateTrainingDiscussionPayload {
  question: string;
  parent_id?: string | null;
  [key: string]: unknown;
}

// ---- Topics ----

/** Topic inside a lesson. */
export interface TrainingTopic {
  id: string;
  title: string;
  content?: string | null;
  [key: string]: unknown;
}

/** Payload for `POST /api/v1/trainings/{id}/sections/{sid}/lessons/{lid}/topics`. */
export interface CreateTopicPayload {
  title: string;
  content?: string | null;
  [key: string]: unknown;
}

/** Payload for `PUT /api/v1/trainings/{id}/sections/{sid}/lessons/{lid}/topics/{tid}`. */
export type UpdateTopicPayload = Partial<CreateTopicPayload>;

// ---- Assessment update ----

/** Payload for `PUT /api/v1/trainings/{id}/assessments/{aid}`. */
export type UpdateTrainingAssessmentPayload = Partial<CreateTrainingAssessmentPayload>;

// ---- Moderation ----

/** Payload for suspend/cancel with reason. */
export interface TrainingModerationPayload {
  reason: string;
}

/** Assessment list filter. */
export interface AssessmentListParams {
  module_id?: string;
  lesson_id?: string;
}

/** Safely displayable Trainings API failure. */
export class TrainingsApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

const trainingsBasePath = "/api/v1/trainings/";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function readNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isPagination(value: unknown): value is TrainingPagination {
  return (
    isRecord(value) &&
    typeof value.total === "number" &&
    typeof value.page === "number" &&
    typeof value.page_size === "number" &&
    typeof value.total_pages === "number"
  );
}

function isTrainingListItem(value: unknown): value is TrainingListItem {
  if (!isRecord(value)) return false;
  const rec = value as Record<string, unknown>;
  return (
    typeof rec.id === "string" &&
    typeof rec.enterprise_id === "string" &&
    typeof rec.title === "string" &&
    typeof rec.category === "string" &&
    typeof rec.status === "string" &&
    (rec.tenant_id === undefined || rec.tenant_id === null || typeof rec.tenant_id === "string") &&
    (rec.enterprise_name === undefined || rec.enterprise_name === null || typeof rec.enterprise_name === "string") &&
    (rec.description === undefined || rec.description === null || typeof rec.description === "string") &&
    (rec.created_at === undefined || rec.created_at === null || typeof rec.created_at === "string") &&
    (rec.updated_at === undefined || rec.updated_at === null || typeof rec.updated_at === "string") &&
    (rec.start_date === undefined || rec.start_date === null || typeof rec.start_date === "string") &&
    (rec.capacity === undefined || rec.capacity === null || typeof rec.capacity === "string" || typeof rec.capacity === "number") &&
    (rec.price === undefined || rec.price === null || typeof rec.price === "string" || typeof rec.price === "number")
  );
}

function isTrainingDetail(value: unknown): value is TrainingDetail {
  if (!isTrainingListItem(value)) return false;
  const rec = value as unknown as Record<string, unknown>;
  const en = rec.enterprise_name;
  return en === undefined || en === null || typeof en === "string";
}

function unwrapApiData(value: unknown): unknown {
  if (!isRecord(value) || !Object.prototype.hasOwnProperty.call(value, "data")) return value;
  return value.data;
}

function readArrayResponse(value: unknown, operation: string): unknown[] {
  const unwrapped = unwrapApiData(value);
  if (Array.isArray(unwrapped)) return unwrapped;
  if (isRecord(unwrapped)) {
    for (const key of ["items", "results", "records"]) {
      if (Array.isArray(unwrapped[key])) return unwrapped[key];
    }
  }
  throw new Error(`Trainings API returned an invalid ${operation} response.`);
}

function normaliseTrainingRecord(value: TrainingListItem | TrainingDetail): TrainingListItem | TrainingDetail {
  const record = value as TrainingListItem & Partial<TrainingDetail> & Record<string, unknown>;
  const normalised = { ...record };
  const schedule = isRecord(record.schedule) ? record.schedule : {};
  const customValues = record.custom_values ?? record.customValues;
  const readCustomScheduleValue = (...keys: string[]): unknown => {
    const normalizedKeys = new Set(keys.map((key) => key.toLowerCase().replace(/[^a-z0-9]/g, "")));
    if (isRecord(customValues)) {
      const match = Object.entries(customValues).find(([key]) => normalizedKeys.has(key.toLowerCase().replace(/[^a-z0-9]/g, "")));
      return match?.[1];
    }
    if (Array.isArray(customValues)) {
      const match = customValues.find((entry) => {
        if (!isRecord(entry)) return false;
        return [entry.key, entry.api_key, entry.stable_key, entry.field_key, entry.label]
          .some((key) => typeof key === "string" && normalizedKeys.has(key.toLowerCase().replace(/[^a-z0-9]/g, "")));
      });
      return isRecord(match) ? match.value : undefined;
    }
    return undefined;
  };
  const readString = (...candidates: unknown[]): string | undefined =>
    candidates.find((candidate): candidate is string => typeof candidate === "string" && candidate.trim().length > 0);
  normalised.start_date = readString(
    record.start_date,
    record.startDate,
    record.training_start_date,
    record.starts_at,
    schedule.start_date,
    schedule.startDate,
    schedule.starts_at,
    readCustomScheduleValue("start_date", "startDate", "training_start_date"),
  ) ?? record.start_date ?? null;
  normalised.end_date = readString(
    record.end_date,
    record.endDate,
    record.training_end_date,
    record.ends_at,
    schedule.end_date,
    schedule.endDate,
    schedule.ends_at,
    readCustomScheduleValue("end_date", "endDate", "training_end_date"),
  ) ?? record.end_date ?? null;
  normalised.start_time = readString(record.start_time, record.startTime, schedule.start_time, schedule.startTime, readCustomScheduleValue("start_time", "startTime"))
    ?? (typeof normalised.start_date === "string" ? normalised.start_date.match(/T(\d{2}:\d{2})/)?.[1] : undefined)
    ?? record.start_time ?? null;
  normalised.end_time = readString(record.end_time, record.endTime, schedule.end_time, schedule.endTime, readCustomScheduleValue("end_time", "endTime"))
    ?? (typeof normalised.end_date === "string" ? normalised.end_date.match(/T(\d{2}:\d{2})/)?.[1] : undefined)
    ?? record.end_time ?? null;
  normalised.enrolment_start = readString(
    record.enrolment_start,
    record.enrolmentStart,
    record.enrollment_start,
    record.enrollmentStart,
    schedule.enrolment_start,
    schedule.enrolmentStart,
    schedule.enrollment_start,
    schedule.enrollmentStart,
    readCustomScheduleValue("enrolment_start", "enrolmentStart", "enrollment_start", "enrollmentStart"),
  ) ?? record.enrolment_start ?? null;
  normalised.enrolment_end = readString(
    record.enrolment_end,
    record.enrolmentEnd,
    record.enrollment_end,
    record.enrollmentEnd,
    schedule.enrolment_end,
    schedule.enrolmentEnd,
    schedule.enrollment_end,
    schedule.enrollmentEnd,
    readCustomScheduleValue("enrolment_end", "enrolmentEnd", "enrollment_end", "enrollmentEnd"),
  ) ?? record.enrolment_end ?? null;
  normalised.time_zone = readString(record.time_zone, record.timezone, record.timeZone, schedule.time_zone, schedule.timezone, schedule.timeZone)
    ?? record.time_zone ?? null;
  for (const key of ["capacity", "price"] as const) {
    const field = normalised[key];
    if (typeof field === "number") normalised[key] = String(field);
  }
  if (!Array.isArray(normalised.sections) && Array.isArray(normalised.sections_typed)) normalised.sections = normalised.sections_typed;
  if (!Array.isArray(normalised.instructor_notes) && Array.isArray(normalised.instructor_notes_typed)) normalised.instructor_notes = normalised.instructor_notes_typed;
  return deepNormalizeMediaUrls(normalised);
}

function parsePaginatedResponse(value: unknown): TrainingPaginatedResponse {
  const unwrapped = unwrapApiData(value);
  const candidate = isRecord(unwrapped) && Array.isArray(unwrapped.results)
    ? { ...unwrapped, items: unwrapped.results }
    : unwrapped;
  if (!isRecord(candidate) || !Array.isArray(candidate.items) || !candidate.items.every(isTrainingListItem) || !isPagination(candidate.pagination)) {
    throw new Error("Trainings API returned an invalid paginated response.");
  }
  return { items: candidate.items, pagination: candidate.pagination };
}

function readErrorMessages(value: unknown): string[] {
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  if (Array.isArray(value)) return value.flatMap(readErrorMessages);
  if (isRecord(value)) return readErrorMessages(value.detail ?? value.message ?? "");
  return [];
}

async function createTrainingsApiError(response: Response, operation: string): Promise<TrainingsApiError> {
  const rawText = await response.text().catch(() => "");
  let body: unknown = null;
  try {
    body = rawText ? (JSON.parse(rawText) as unknown) : null;
  } catch {
    body = null;
  }
  const fieldErrors: Record<string, string[]> = {};
  if (isRecord(body) && Array.isArray(body.detail)) {
    for (const detail of body.detail) {
      if (!isRecord(detail) || !Array.isArray(detail.loc)) continue;
      const field = [...detail.loc].reverse().find((item): item is string => typeof item === "string");
      const messages = readErrorMessages(detail.msg);
      if (field && messages.length > 0) fieldErrors[field] = [...(fieldErrors[field] ?? []), ...messages];
    }
  }
  const detail = readErrorMessages(body)[0];
  const responseText = rawText.trim();
  const isHtmlErrorPage = /^<!doctype\s+html|^<html[\s>]/i.test(responseText);
  const isGatewayFailure = response.status === 502 || response.status === 503 || response.status === 504;
  const tenantMismatchMessage = response.status === 403 && detail === "Not authorized for this tenant"
    ? "Your active organization does not own this training. Sign out and sign in with the correct organization, then retry."
    : null;
  const message = tenantMismatchMessage ?? detail ?? (isGatewayFailure
    ? `The server is temporarily unavailable, so we could not ${operation} (HTTP ${response.status}). Your editor content is still open; please retry shortly. If this keeps happening, contact support with the status code.`
    : isHtmlErrorPage
      ? `Unable to ${operation} (HTTP ${response.status}). The server returned an HTML error page; please retry or contact support with the status code.`
      : responseText
        ? `Unable to ${operation} (HTTP ${response.status}): ${responseText.slice(0, 300)}`
        : `Unable to ${operation} (HTTP ${response.status}).`);
  return new TrainingsApiError(message, response.status, fieldErrors);
}

function toSearchParams(params: Record<string, unknown>): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  return sp;
}

function getAttachmentFilename(contentDisposition: string | null): string | null {
  if (!contentDisposition) return null;
  const enc = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition)?.[1];
  if (enc) {
    try {
      return decodeURIComponent(enc);
    } catch {
      return null;
    }
  }
  const m = /filename=(?:"([^"]+)"|([^;\s]+))/i.exec(contentDisposition);
  return m?.[1] ?? m?.[2] ?? null;
}

// ---------------------------------------------------------------------------
// Core CRUD + list/search + lifecycle
// ---------------------------------------------------------------------------

/** Lists Trainings scoped by the caller's auth context. */
export async function listTrainings(params: TrainingListParams = {}): Promise<TrainingPaginatedResponse> {
  const sp = toSearchParams(params as Record<string, unknown>);
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  const res = await fetch(`${trainingsBasePath}${qs}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load trainings");
  const value = (await res.json()) as unknown;
  const parsed = parsePaginatedResponse(value);
  return { items: parsed.items.map((item) => normaliseTrainingListItem(normaliseTrainingRecord(item) as TrainingListItem)), pagination: parsed.pagination };
}

export interface TrainingUploadResponse {
  url: string;
  name: string;
  size: number;
  asset_id?: string;
  type?: string | null;
  purpose?: string | null;
}

async function prepareTrainingMediaFile(file: File, purpose: "lesson_video" | "lesson_pdf" | "lesson_document" | "image"): Promise<File> {
  const isAvif = file.type.toLowerCase() === "image/avif" || file.name.toLowerCase().endsWith(".avif");
  if (purpose !== "image" || !isAvif) return file;
  if (typeof createImageBitmap !== "function") {
    throw new Error("This browser cannot convert AVIF images. Please save the image as PNG, JPEG, or WebP and upload it again.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This AVIF image could not be opened for conversion. Please save it as PNG, JPEG, or WebP and upload it again.");
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The AVIF image could not be prepared for upload.");
    context.drawImage(bitmap, 0, 0);
    const convertedBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("The AVIF image could not be converted to PNG."));
      }, "image/png");
    });
    const convertedName = file.name.replace(/\.avif$/i, "") || "image";
    return new File([convertedBlob], `${convertedName}.png`, { type: "image/png", lastModified: file.lastModified });
  } finally {
    bitmap.close();
  }
}

export type TrainingUploadProgress = (percent: number) => void;
type TrainingUploadPurpose = "lesson_video" | "lesson_pdf" | "lesson_document" | "image";

function createTrainingUploadFormData(
  uploadFile: File,
  purpose: TrainingUploadPurpose,
  fieldKey?: string,
): FormData {
  const formData = new FormData();
  formData.append("file", uploadFile);
  formData.append("purpose", purpose);
  if (fieldKey) formData.append("field_key", fieldKey);
  return formData;
}

function isTrainingUploadFieldKeyError(responseText: string): boolean {
  return responseText.toLowerCase().includes("field_key");
}

function parseTrainingUploadResponse(responseText: string, uploadFile: File): TrainingUploadResponse {
  let response: unknown = null;
  try {
    response = responseText ? (JSON.parse(responseText) as unknown) : null;
  } catch {
    throw new Error("Trainings API returned an invalid media upload response.");
  }
  const unwrapped = unwrapApiData(response);
  const value = Array.isArray(unwrapped) ? unwrapped[0] : unwrapped;
  if (!isRecord(value)) throw new Error("Trainings API returned an invalid media upload response.");
  const nestedAsset = isRecord(value.asset) ? value.asset : null;
  const readAssetId = (candidate: unknown): string | undefined => {
    if (typeof candidate === "string" && candidate.trim()) return candidate;
    if (typeof candidate === "number" && Number.isFinite(candidate)) return String(candidate);
    return undefined;
  };
  const assetId = readAssetId(value.asset_id)
    ?? readAssetId(value.assetId)
    ?? readAssetId(value.asset_key)
    ?? readAssetId(value.id)
    ?? (nestedAsset ? readAssetId(nestedAsset.asset_id) ?? readAssetId(nestedAsset.id) : undefined);
  const url = assetId
    ? `/api/v1/media/${encodeURIComponent(assetId)}/file`
    : typeof value.asset_url === "string" && value.asset_url.trim()
      ? value.asset_url
      : typeof value.url === "string" && value.url.trim()
        ? value.url
        : typeof value.file_url === "string" && value.file_url.trim()
          ? value.file_url
          : typeof value.download_url === "string" && value.download_url.trim()
            ? value.download_url
            : "";
  if (!url) throw new Error("Trainings API returned an upload response without a media URL.");
  return {
    url: normalizeMediaOrigin(url),
    name: typeof value.name === "string" && value.name.trim() ? value.name : uploadFile.name,
    size: typeof value.size === "number" && Number.isFinite(value.size) ? value.size : uploadFile.size,
    ...(assetId ? { asset_id: assetId } : {}),
    ...(typeof value.type === "string" ? { type: value.type } : typeof value.mime_type === "string" ? { type: value.mime_type } : {}),
  };
}

/**
 * `fetch` cannot report request upload progress, so progress-aware callers use the same-origin
 * cookie-authenticated XHR path. Auth refresh and the 400 `field_key` fallback are preserved.
 */
function uploadTrainingMediaWithProgress(
  uploadFile: File,
  purpose: TrainingUploadPurpose,
  fieldKey: string | undefined,
  onProgress: TrainingUploadProgress,
): Promise<TrainingUploadResponse> {
  return new Promise((resolve, reject) => {
    let refreshedAfterUnauthorized = false;
    const send = (includeFieldKey: boolean) => {
      const request = new XMLHttpRequest();
      request.open("POST", `${trainingsBasePath}upload`, true);
      request.withCredentials = true;
      request.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        onProgress(toTrainingUploadPercent(event.loaded, event.total));
      };
      request.upload.onload = () => onProgress(100);
      request.onerror = () => reject(new Error("The upload could not reach the Training media service."));
      request.onload = () => {
        const responseText = request.responseText ?? "";
        if (request.status === 401 && !refreshedAfterUnauthorized) {
          refreshedAfterUnauthorized = true;
          void refreshAuthSessionSingleFlight()
            .then(() => send(includeFieldKey))
            .catch(() => {
              void createTrainingsApiError(new Response(responseText, { status: request.status }), "upload training media").then(reject);
            });
          return;
        }
        if (request.status === 400 && includeFieldKey && fieldKey && isTrainingUploadFieldKeyError(responseText)) {
          send(false);
          return;
        }
        if (request.status < 200 || request.status >= 300) {
          void createTrainingsApiError(new Response(responseText, { status: request.status }), "upload training media").then(reject);
          return;
        }
        try {
          resolve(parseTrainingUploadResponse(responseText, uploadFile));
        } catch (error) {
          reject(error);
        }
      };
      request.send(createTrainingUploadFormData(uploadFile, purpose, includeFieldKey ? fieldKey : undefined));
    };
    send(Boolean(fieldKey));
  });
}

/** Uploads Training or lesson media and returns the hosted URL accepted by Training APIs. */
export async function uploadTrainingMedia(
  file: File,
  purpose: TrainingUploadPurpose,
  fieldKey?: string,
  onProgress?: TrainingUploadProgress,
): Promise<TrainingUploadResponse> {
  const uploadFile = await prepareTrainingMediaFile(file, purpose);
  if (onProgress) return uploadTrainingMediaWithProgress(uploadFile, purpose, fieldKey, onProgress);

  let res = await fetch(`${trainingsBasePath}upload`, {
    method: "POST",
    body: createTrainingUploadFormData(uploadFile, purpose, fieldKey),
    credentials: "include",
  });
  if (!res.ok && res.status === 400 && fieldKey) {
    const errorClone = res.clone();
    const errorText = await errorClone.text().catch(() => "");
    if (isTrainingUploadFieldKeyError(errorText)) {
      const fallbackRes = await fetch(`${trainingsBasePath}upload`, {
        method: "POST",
        body: createTrainingUploadFormData(uploadFile, purpose),
        credentials: "include",
      });
      if (fallbackRes.ok) {
        res = fallbackRes;
      }
    }
  }
  if (!res.ok) throw await createTrainingsApiError(res, "upload training media");
  return parseTrainingUploadResponse(await res.text(), uploadFile);
}

function normaliseTrainingListItem(item: TrainingListItem): TrainingListItem {
  if (typeof item.primary_image !== "string" || item.primary_image.trim().length === 0) return { ...item, primary_image: null };
  return { ...item, primary_image: item.primary_image.trim() };
}

/** Searches Trainings via the classified search endpoint. */
export async function searchTrainings(params: TrainingSearchParams = {}): Promise<TrainingPaginatedResponse> {
  const sp = toSearchParams(params as Record<string, unknown>);
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  const res = await fetch(`/api/v1/search/trainings${qs}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "search trainings");
  const parsed = parsePaginatedResponse((await res.json()) as unknown);
  return { items: parsed.items.map((item) => normaliseTrainingListItem(normaliseTrainingRecord(item) as TrainingListItem)), pagination: parsed.pagination };
}

/** Creates a Training. */
export async function createTraining(payload: CreateTrainingPayload): Promise<TrainingDetail> {
  const res = await fetch(trainingsBasePath, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(deepNormalizeMediaUrls(payload)),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "create this training");
  const value = (await res.json()) as unknown;
  if (!isTrainingDetail(value) && !isTrainingListItem(value)) throw new Error("Trainings API returned an invalid created training response.");
  return normaliseTrainingRecord(value as TrainingDetail) as TrainingDetail;
}

/** Retrieves one Training by id, optionally through a caller-owned authenticated proxy path. */
export async function getTrainingById(trainingId: string, endpointBasePath = trainingsBasePath): Promise<TrainingDetail> {
  const res = await fetch(`${endpointBasePath}${encodeURIComponent(trainingId)}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load this training");
  const value = unwrapApiData((await res.json()) as unknown);
  if (!isTrainingDetail(value)) throw new Error("Trainings API returned an invalid training response.");
  return normaliseTrainingRecord(value) as TrainingDetail;
}

/** Partially updates a Training. */
export async function updateTraining(trainingId: string, payload: UpdateTrainingPayload): Promise<TrainingDetail> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(deepNormalizeMediaUrls(payload)),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "update this training");
  const value = (await res.json()) as unknown;
  if (!isTrainingDetail(value) && !isTrainingListItem(value)) throw new Error("Trainings API returned an invalid updated training response.");
  return normaliseTrainingRecord(value as TrainingDetail) as TrainingDetail;
}

/** Deletes a Training. */
export async function deleteTraining(trainingId: string): Promise<void> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}`, { method: "DELETE", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "delete this training");
}

/** Duplicates a Training. */
export async function duplicateTraining(trainingId: string): Promise<TrainingDetail> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/duplicate`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "duplicate this training");
  const value = (await res.json()) as unknown;
  if (!isTrainingDetail(value) && !isTrainingListItem(value)) throw new Error("Trainings API returned an invalid duplicated training response.");
  return value as TrainingDetail;
}

/** Patches Training status (`PATCH /status` — body `{status, reason?}`). */
export async function updateTrainingStatus(trainingId: string, payload: TrainingStatusUpdatePayload): Promise<TrainingDetail> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/status`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "update training status");
  const value = (await res.json()) as unknown;
  if (!isTrainingDetail(value) && !isTrainingListItem(value)) throw new Error("Trainings API returned an invalid status-updated training response.");
  return value as TrainingDetail;
}

/** Unpublishes a Training. */
export async function unpublishTraining(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/unpublish`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "unpublish this training");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Archives a Training. */
export async function archiveTraining(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/archive`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "archive this training");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Restores an archived Training to draft — `POST /trainings/{id}/restore`. */
export async function restoreTraining(trainingId: string): Promise<TrainingDetail> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/restore`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "restore this training");
  const value = (await res.json()) as unknown;
  if (!isTrainingDetail(value) && !isTrainingListItem(value)) throw new Error("Trainings API returned an invalid restored training response.");
  return value as TrainingDetail;
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

/** Lists sections for a Training. */
export async function getTrainingSections(trainingId: string): Promise<unknown[]> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load training sections");
  return deepNormalizeMediaUrls(readArrayResponse(await res.json(), "sections"));
}

/** Creates a section. */
export async function createTrainingSection(trainingId: string, payload: CreateTrainingSectionPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "create this section");
  return (await res.json()) as unknown;
}

/** Updates a section. */
export async function updateTrainingSection(trainingId: string, sectionId: string, payload: UpdateTrainingSectionPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "update this section");
  return (await res.json()) as unknown;
}

/** Reorders sections (`POST /sections/reorder`). */
export async function reorderTrainingSections(trainingId: string, payload: ReorderPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/reorder`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "reorder sections");
  return (await res.json().catch(() => null)) as unknown;
}

/** Reorders modules (`POST /modules/reorder`). */
export async function reorderTrainingModules(trainingId: string, payload: ReorderPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/modules/reorder`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "reorder modules");
  return (await res.json().catch(() => null)) as unknown;
}

// ---------------------------------------------------------------------------
// Lessons
// ---------------------------------------------------------------------------

/** Creates a lesson under a section. */
export async function createTrainingLesson(
  trainingId: string,
  sectionId: string,
  payload: CreateTrainingLessonPayload,
): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(deepNormalizeMediaUrls(payload)),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "create this lesson");
  return deepNormalizeMediaUrls((await res.json()) as unknown);
}

/** Updates a lesson. */
export async function updateTrainingLesson(
  trainingId: string,
  sectionId: string,
  lessonId: string,
  payload: UpdateTrainingLessonPayload,
): Promise<unknown> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}`,
    { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(deepNormalizeMediaUrls(payload)) },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "update this lesson");
  return deepNormalizeMediaUrls((await res.json()) as unknown);
}

/** Deletes a lesson. */
export async function deleteTrainingLesson(trainingId: string, sectionId: string, lessonId: string): Promise<unknown> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}`,
    { method: "DELETE", credentials: "include" },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "delete this lesson");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Reorders lessons within a section. */
export async function reorderTrainingLessons(trainingId: string, sectionId: string, payload: ReorderPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/reorder`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "reorder lessons");
  return (await res.json().catch(() => null)) as unknown;
}

// ---------------------------------------------------------------------------
// Assessments / Assignments / Question bank
// ---------------------------------------------------------------------------

/** Lists assessments for a Training — supports `?module_id&lesson_id` filtering. */
export async function listTrainingAssessments(trainingId: string, params: AssessmentListParams = {}): Promise<unknown[]> {
  const sp = toSearchParams(params as Record<string, unknown>);
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments${qs}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load assessments");
  return readArrayResponse(await res.json(), "assessments");
}

/** Gets one assessment with its questions and submissions metadata. */
export async function getTrainingAssessment(trainingId: string, assessmentId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments/${encodeURIComponent(assessmentId)}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load this assessment");
  return unwrapApiData((await res.json()) as unknown);
}

/** Lists learner submissions for an assessment. */
export async function listTrainingAssessmentSubmissions(
  trainingId: string,
  assessmentId: string,
  params: AssessmentSubmissionsParams = {},
): Promise<AssessmentSubmissionsResponse> {
  const searchParams = toSearchParams({
    page: params.page ?? 1,
    page_size: params.page_size ?? 20,
    status: params.status ?? "all",
    search: params.search,
    from_date: params.from_date,
    to_date: params.to_date,
    order: params.order ?? "newest",
  });
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments/${encodeURIComponent(assessmentId)}/submissions?${searchParams.toString()}`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) throw await createTrainingsApiError(res, "load assessment submissions");

  const raw: unknown = await res.json();
  const unwrapped = unwrapApiData(raw);
  const responseRecord = isRecord(unwrapped) ? unwrapped : {};
  const nestedData = isRecord(responseRecord.data) ? responseRecord.data : responseRecord;
  const rawItems = Array.isArray(unwrapped)
    ? unwrapped
    : Array.isArray(nestedData.items)
      ? nestedData.items
      : Array.isArray(nestedData.results)
        ? nestedData.results
        : Array.isArray(nestedData.records)
          ? nestedData.records
          : Array.isArray(nestedData.submissions)
            ? nestedData.submissions
            : [];
  const pagination = isRecord(nestedData.pagination) ? nestedData.pagination : nestedData;
  const items = rawItems.flatMap((value): AssessmentSubmissionListItem[] => {
    if (!isRecord(value)) return [];
    const id = value.submission_id ?? value.id ?? value.attempt_id;
    if (typeof id !== "string" || !id.trim() || (value.status !== "pending" && value.status !== "evaluated")) return [];
    const rawScore = value.final_score ?? value.score ?? value.auto_score;
    const rawScorePercent = value.score_percent;
    return [{
      id,
      attempt_id: typeof value.attempt_id === "string" ? value.attempt_id : null,
      participant_name: typeof (value.learner_name ?? value.participant_name) === "string" ? String(value.learner_name ?? value.participant_name) : null,
      participant_email: typeof (value.learner_email ?? value.participant_email) === "string" ? String(value.learner_email ?? value.participant_email) : null,
      attempt_number: typeof value.attempt_number === "number" ? value.attempt_number : null,
      status: value.status,
      needs_manual: value.needs_manual_grading === true || value.needs_manual === true,
      score: typeof rawScore === "number" && Number.isFinite(rawScore) ? rawScore : null,
      total_points: typeof value.total_points === "number" && Number.isFinite(value.total_points) && value.total_points >= 0 ? value.total_points : null,
      score_percent: typeof rawScorePercent === "number" && Number.isFinite(rawScorePercent) ? rawScorePercent : null,
      passed: typeof value.passed === "boolean" ? value.passed : null,
      submitted_at: typeof value.submitted_at === "string" ? value.submitted_at : null,
      is_legacy: value.is_legacy === true,
    }];
  });
  const page = typeof pagination.page === "number" && Number.isInteger(pagination.page) && pagination.page >= 1 ? pagination.page : params.page ?? 1;
  const pageSize = typeof pagination.page_size === "number" && Number.isInteger(pagination.page_size) && pagination.page_size >= 1 ? pagination.page_size : params.page_size ?? 20;
  const total = typeof pagination.total === "number" && Number.isFinite(pagination.total) && pagination.total >= 0 ? pagination.total : items.length;
  const totalPages = typeof pagination.total_pages === "number" && Number.isInteger(pagination.total_pages) && pagination.total_pages >= 0
    ? pagination.total_pages
    : Math.ceil(total / Math.max(pageSize, 1));
  const rawStatusCounts = isRecord(nestedData.status_counts) ? nestedData.status_counts : {};
  const statusCounts = {
    all: typeof rawStatusCounts.all === "number" && Number.isFinite(rawStatusCounts.all) ? rawStatusCounts.all : total,
    pending: typeof rawStatusCounts.pending === "number" && Number.isFinite(rawStatusCounts.pending) ? rawStatusCounts.pending : items.filter((item) => item.status === "pending").length,
    evaluated: typeof rawStatusCounts.evaluated === "number" && Number.isFinite(rawStatusCounts.evaluated) ? rawStatusCounts.evaluated : items.filter((item) => item.status === "evaluated").length,
  };
  return {
    assessment_id: typeof nestedData.assessment_id === "string" ? nestedData.assessment_id : null,
    assessment_title: typeof nestedData.assessment_title === "string" ? nestedData.assessment_title : null,
    items,
    total,
    page,
    page_size: pageSize,
    total_pages: totalPages,
    status_counts: statusCounts,
  };
}

/** Creates an assessment. */
export async function createTrainingAssessment(trainingId: string, payload: CreateTrainingAssessmentPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "create this assessment");
  return (await res.json()) as unknown;
}

/** Gets question bank. */
export async function getTrainingQuestionBank(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/question-bank`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load question bank");
  return (await res.json()) as unknown;
}

/** Adds questions to an assessment. */
export async function addAssessmentQuestions(trainingId: string, assessmentId: string, payload: CreateAssessmentQuestionPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments/${encodeURIComponent(assessmentId)}/questions`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "add questions to this assessment");
  return (await res.json()) as unknown;
}

/** Submits an assessment. */
export async function submitTrainingAssessment(trainingId: string, assessmentId: string, payload: SubmitAssessmentPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments/${encodeURIComponent(assessmentId)}/submit`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "submit this assessment");
  return (await res.json()) as unknown;
}

/** Grades an assessment submission. */
export async function gradeAssessmentSubmission(
  trainingId: string,
  assessmentId: string,
  submissionId: string,
  payload: GradeSubmissionPayload,
): Promise<GradeAssessmentSubmissionResponse> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments/${encodeURIComponent(assessmentId)}/submissions/${encodeURIComponent(submissionId)}/grade`,
    { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "grade this assessment submission");
  const raw: unknown = await res.json();
  const unwrapped = unwrapApiData(raw);
  if (!isRecord(unwrapped)) throw new Error("Training API returned an invalid grade response.");
  return {
    submission_id: readNullableString(unwrapped.submission_id),
    status: unwrapped.status === "pending" || unwrapped.status === "evaluated" ? unwrapped.status : null,
    final_score: readFiniteNumber(unwrapped.final_score ?? unwrapped.score),
    total_points: readFiniteNumber(unwrapped.total_points),
    score_percent: readFiniteNumber(unwrapped.score_percent),
    passed: typeof unwrapped.passed === "boolean" ? unwrapped.passed : null,
    feedback: readNullableString(unwrapped.feedback),
  };
}

/** Gets assessment submission review. */
export async function getAssessmentSubmissionReview(trainingId: string, assessmentId: string, submissionId: string): Promise<AssessmentSubmissionReview> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments/${encodeURIComponent(assessmentId)}/submissions/${encodeURIComponent(submissionId)}/review`,
    { credentials: "include", cache: "no-store" },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "load assessment submission review");
  const raw: unknown = await res.json();
  const unwrapped = unwrapApiData(raw);
  if (!isRecord(unwrapped)) throw new Error("Training API returned an invalid submission review.");
  const rawAnswers = Array.isArray(unwrapped.review)
    ? unwrapped.review
    : Array.isArray(unwrapped.answers)
      ? unwrapped.answers
      : [];
  const review = rawAnswers.flatMap((value, index): AssessmentSubmissionAnswer[] => {
    if (!isRecord(value)) return [];
    const answer = value.given ?? value.answer ?? value.user_answer ?? null;
    const correct = value.correct ?? value.correct_answer ?? null;
    const questionType = readNullableString(value.question_type ?? value.type);
    return [{
      question_id: readNullableString(value.question_id ?? value.id),
      question_text: readNullableString(value.question_text ?? value.question) ?? `Question ${index + 1}`,
      question_type: questionType,
      given: answer,
      correct,
      explanation: readNullableString(value.explanation),
      points: readFiniteNumber(value.points),
      points_awarded: readFiniteNumber(value.points_awarded),
      needs_manual: value.needs_manual === true || value.needs_manual_grading === true || correct === null,
    }];
  });
  const status = unwrapped.status === "pending" || unwrapped.status === "evaluated" ? unwrapped.status : null;
  return {
    submission_id: readNullableString(unwrapped.submission_id ?? unwrapped.id),
    attempt_id: readNullableString(unwrapped.attempt_id),
    assessment_id: readNullableString(unwrapped.assessment_id),
    status,
    auto_score: readFiniteNumber(unwrapped.auto_score),
    final_score: readFiniteNumber(unwrapped.final_score),
    score: readFiniteNumber(unwrapped.score),
    total_points: readFiniteNumber(unwrapped.total_points),
    score_percent: readFiniteNumber(unwrapped.score_percent),
    passed: typeof unwrapped.passed === "boolean" ? unwrapped.passed : null,
    feedback: readNullableString(unwrapped.feedback),
    review,
  };
}

/** Lists assignments for a Training — `GET /trainings/{id}/assignments`.
 *  Backend currently returns 405; gracefully returns [] until the endpoint is implemented. */
export async function listTrainingAssignments(trainingId: string): Promise<unknown[]> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assignments`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) return [];
  return readArrayResponse(await res.json(), "assignments");
}

/** Creates an assignment. */
export async function createTrainingAssignment(trainingId: string, payload: CreateTrainingAssignmentPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assignments`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "create this assignment");
  return (await res.json()) as unknown;
}

/** Deletes an assignment — `DELETE /trainings/{id}/assignments/{assignment_id}`. */
export async function deleteTrainingAssignment(trainingId: string, assignmentId: string): Promise<void> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assignments/${encodeURIComponent(assignmentId)}`, {
    method: "DELETE",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) throw await createTrainingsApiError(res, "delete this assignment");
}

/** Submits an assignment. */
export async function submitTrainingAssignment(trainingId: string, assignmentId: string, payload: SubmitAssignmentPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assignments/${encodeURIComponent(assignmentId)}/submit`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "submit this assignment");
  return (await res.json()) as unknown;
}

/** Grades an assignment submission. */
export async function gradeAssignmentSubmission(
  trainingId: string,
  assignmentId: string,
  submissionId: string,
  payload: GradeSubmissionPayload,
): Promise<unknown> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}/grade`,
    { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "grade this assignment submission");
  return (await res.json()) as unknown;
}

// ---------------------------------------------------------------------------
// Enrolments / Orders / Waitlist / Checkout
// ---------------------------------------------------------------------------

/** Lists my enrolments. */
export async function listMyTrainingEnrolments(): Promise<unknown[]> {
  const res = await fetch(`${trainingsBasePath}my/enrolments`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load my training enrolments");
  return readArrayResponse(await res.json(), "my enrolments");
}

/** Enrols in a Training. */
export async function enrolInTraining(trainingId: string, payload: Record<string, unknown> = {}): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/enrol`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "enrol in this training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Lists enrolments for a Training. */
export async function listTrainingEnrolments(trainingId: string): Promise<unknown[]> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/enrolments`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load training enrolments");
  return readArrayResponse(await res.json(), "training enrolments");
}

/** Cancels an enrolment. */
export async function cancelTrainingEnrolment(trainingId: string, enrolId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/enrolments/${encodeURIComponent(enrolId)}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw await createTrainingsApiError(res, "cancel this enrolment");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Approves an enrolment. */
export async function approveTrainingEnrolment(trainingId: string, enrolId: string, reason?: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/enrolments/${encodeURIComponent(enrolId)}/approve`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "approved", ...(reason ? { reason } : {}) }),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "approve this enrolment");
  return (await res.json().catch(() => null)) as unknown;
}

/** Checkout / purchase a Training — `POST /trainings/{id}/checkout` with `TrainingCheckoutRequest`. */
export interface TrainingCheckoutRequest {
  participant_name: string;
  participant_email: string;
  quantity?: number;
  coupon_code?: string;
  payment_provider?: "marketplace" | "merchant";
}

export async function checkoutTraining(trainingId: string, payload: TrainingCheckoutRequest): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/checkout`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "checkout this training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Lists orders for a Training. */
export async function listTrainingOrders(trainingId: string): Promise<unknown[]> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/orders`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(`Training orders request failed (${res.status}).`);
  const value = (await res.json()) as unknown;
  if (Array.isArray(value)) return value;
  if (isRecord(value) && Array.isArray(value.items)) return value.items as unknown[];
  return [];
}

/** Patches order status — `PATCH /orders/{id}/status` with `{ status, reason? }`. */
export async function patchTrainingOrderStatus(trainingId: string, orderId: string, payload: { status: string; reason?: string }): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "update order status");
  return (await res.json()) as unknown;
}

/** Joins waitlist. */
export async function joinTrainingWaitlist(trainingId: string, payload: Record<string, unknown> = {}): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/waitlist`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "join waitlist for this training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Leaves waitlist. */
export async function leaveTrainingWaitlist(trainingId: string, entryId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/waitlist/${encodeURIComponent(entryId)}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw await createTrainingsApiError(res, "leave waitlist");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

// ---------------------------------------------------------------------------
// Wishlist
// ---------------------------------------------------------------------------

/** Lists the current user's wishlist — `GET /trainings/my/wishlist`. */
export async function listTrainingWishlist(): Promise<unknown[]> {
  const res = await fetch(`${trainingsBasePath}my/wishlist`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load your wishlist");
  const value = (await res.json()) as unknown;
  if (Array.isArray(value)) return value;
  if (isRecord(value) && Array.isArray(value.items)) return value.items as unknown[];
  return [];
}

/** Adds a training to the wishlist — `POST /trainings/{id}/wishlist`. */
export async function addTrainingToWishlist(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/wishlist`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "add this training to your wishlist");
  return (await res.json().catch(() => null)) as unknown;
}

/** Removes a training from the wishlist — `DELETE /trainings/{id}/wishlist`. */
export async function removeTrainingFromWishlist(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/wishlist`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw await createTrainingsApiError(res, "remove this training from your wishlist");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

// ---------------------------------------------------------------------------
// Progress / Content / Live sessions / Certificate / Calendar etc.
// ---------------------------------------------------------------------------

/** Gets training progress, optionally scoped to an enrolled participant email. */
export async function getTrainingProgress(trainingId: string, participantEmail?: string): Promise<unknown> {
  const query = participantEmail?.trim() ? `?participant_email=${encodeURIComponent(participantEmail.trim())}` : "";
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/progress${query}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load training progress");
  return unwrapApiData((await res.json()) as unknown);
}

/** Gets training content (sections/lessons for learner) — supports `?is_preview=true` draft gating. */
export async function getTrainingContent(trainingId: string, isPreview = false): Promise<unknown> {
  const qs = isPreview ? "?is_preview=true" : "";
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/content${qs}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load training content");
  return deepNormalizeMediaUrls(unwrapApiData((await res.json()) as unknown));
}

/** Gets a single lesson — `GET /sections/{sid}/lessons/{lid}` with optional `?is_preview`. */
export async function getTrainingLesson(trainingId: string, sectionId: string, lessonId: string, isPreview = false): Promise<unknown> {
  const qs = isPreview ? "?is_preview=true" : "";
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}${qs}`,
    { credentials: "include", cache: "no-store" },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "load this lesson");
  return deepNormalizeMediaUrls(unwrapApiData((await res.json()) as unknown));
}

/** Downloads one lesson's protected media/content. */
export async function downloadTrainingLesson(trainingId: string, sectionId: string, lessonId: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/download`, { credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "download this lesson");
  return { blob: await res.blob(), filename: getAttachmentFilename(res.headers.get("Content-Disposition")) };
}

/** Completes a lesson. */
export async function completeTrainingLesson(trainingId: string, payload: CompleteLessonPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/progress/complete-lesson`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "complete this lesson");
  return (await res.json().catch(() => null)) as unknown;
}

/** Lists live sessions. */
export async function listTrainingLiveSessions(trainingId: string): Promise<unknown[]> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/live-sessions`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load live sessions");
  return readArrayResponse(await res.json(), "live sessions");
}

/** Creates a live session. */
export async function createTrainingLiveSession(trainingId: string, payload: CreateLiveSessionPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/live-sessions`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "create this live session");
  return (await res.json()) as unknown;
}

/** Marks attendance for a live session. */
export async function markLiveSessionAttendance(trainingId: string, sessionId: string, payload: Record<string, unknown> = {}): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/live-sessions/${encodeURIComponent(sessionId)}/attendance`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "mark attendance for this session");
  return (await res.json().catch(() => null)) as unknown;
}

/** Gets training certificate (may be PDF or JSON). Requires participant_email. */
export async function getTrainingCertificate(trainingId: string, participantEmail: string): Promise<Blob | unknown> {
  if (!participantEmail.trim()) throw new Error("Participant email is required to load the certificate.");
  const url = new URL(`${trainingsBasePath}${encodeURIComponent(trainingId)}/certificate`, window.location.origin);
  url.searchParams.set("participant_email", participantEmail.trim());
  const res = await fetch(url.toString(), { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load training certificate");
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("application/pdf") || ct.includes("octet-stream")) return res.blob();
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Downloads training calendar. */
export async function downloadTrainingCalendar(trainingId: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/calendar.ics`, { credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "download training calendar");
  return { blob: await res.blob(), filename: getAttachmentFilename(res.headers.get("Content-Disposition")) };
}

/** Downloads all downloadable training content as provided by the API. */
export async function downloadTrainingDownloads(trainingId: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/downloads`, { credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "download training content");
  return { blob: await res.blob(), filename: getAttachmentFilename(res.headers.get("Content-Disposition")) };
}

/** Downloads the generated training notes PDF. */
export async function downloadTrainingNotesPdf(trainingId: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/notes.pdf`, { credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "download training notes");
  return { blob: await res.blob(), filename: getAttachmentFilename(res.headers.get("Content-Disposition")) };
}

/** Retrieves uploaded training media by its stored filename. */
export async function getTrainingUploadedMedia(storedName: string): Promise<Blob> {
  const res = await fetch(`${trainingsBasePath}upload/${encodeURIComponent(storedName)}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load training media");
  return res.blob();
}

/** Gets meeting link. */
export async function getTrainingMeetingLink(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/meeting-link`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load meeting link");
  return (await res.json()) as unknown;
}

/** Lists discussions. */
export async function listTrainingDiscussions(trainingId: string): Promise<unknown[]> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/discussions`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load discussions");
  const value = (await res.json()) as unknown;
  if (!Array.isArray(value)) throw new Error("Trainings API returned an invalid discussions response.");
  return value;
}

/** Creates a discussion. */
export async function createTrainingDiscussion(trainingId: string, payload: CreateTrainingDiscussionPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/discussions`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "create this discussion");
  return (await res.json()) as unknown;
}

/** Creates an announcement. */
export async function createTrainingAnnouncement(trainingId: string, payload: CreateTrainingAnnouncementPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/announcements`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "create this announcement");
  return (await res.json().catch(() => null)) as unknown;
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

/** Base path for the admin approval endpoints. Platform Admin passes its bearer-token BFF
 * (`/api/platform-super-admin/training-approvals`); Enterprise Admin uses the cookie rewrite default. */
export const trainingsAdminBasePath = "/api/v1/admin/trainings";

/** Lists pending trainings for admin approval. */
export async function listPendingTrainings(params: { page?: number; page_size?: number; enterprise_id?: string; category?: string } = {}, adminBasePath: string = trainingsAdminBasePath): Promise<unknown> {
  const sp = toSearchParams(params as Record<string, unknown>);
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  const res = await fetch(`${adminBasePath}/pending${qs}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load pending trainings");
  return (await res.json()) as unknown;
}

/** Approves a pending training. */
export async function approveTraining(trainingId: string, adminBasePath: string = trainingsAdminBasePath): Promise<unknown> {
  const res = await fetch(`${adminBasePath}/${encodeURIComponent(trainingId)}/approve`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "approve this training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Rejects a pending training. */
export async function rejectTraining(trainingId: string, adminBasePath: string = trainingsAdminBasePath): Promise<unknown> {
  const res = await fetch(`${adminBasePath}/${encodeURIComponent(trainingId)}/reject`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "reject this training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Publishes a training via admin. */
export async function publishTraining(trainingId: string, adminBasePath: string = trainingsAdminBasePath): Promise<unknown> {
  const res = await fetch(`${adminBasePath}/${encodeURIComponent(trainingId)}/publish`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "publish this training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Admin detail view for approval review — `GET /admin/trainings/{id}`. */
export async function adminGetTraining(trainingId: string, adminBasePath: string = trainingsAdminBasePath): Promise<unknown> {
  const res = await fetch(`${adminBasePath}/${encodeURIComponent(trainingId)}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "get admin training detail");
  return (await res.json()) as unknown;
}

/** Admin requests changes before approval — `POST /admin/trainings/{id}/request-changes`. */
export async function requestChangesTraining(trainingId: string, reason: string, adminBasePath: string = trainingsAdminBasePath): Promise<unknown> {
  const res = await fetch(`${adminBasePath}/${encodeURIComponent(trainingId)}/request-changes`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "request changes on training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Publishes a training (enterprise) — `POST /trainings/{id}/publish`. */
export async function publishTrainingEnterprise(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/publish`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "publish this training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Suspends a training — `POST /trainings/{id}/suspend` with reason. */
export async function suspendTraining(trainingId: string, payload: TrainingModerationPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/suspend`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "suspend this training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Cancels a training — `POST /trainings/{id}/cancel` with reason. */
export async function cancelTraining(trainingId: string, payload: TrainingModerationPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/cancel`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "cancel this training");
  return (await res.json().catch(() => null)) as unknown;
}

/** Deletes a section — `DELETE /trainings/{id}/sections/{sid}`. */
export async function deleteTrainingSection(trainingId: string, sectionId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw await createTrainingsApiError(res, "delete this section");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

// ---- Topics CRUD ----

/** Lists topics for a lesson — `GET /lessons/{lid}/topics`. */
export async function listLessonTopics(trainingId: string, sectionId: string, lessonId: string): Promise<unknown[]> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/topics`,
    { credentials: "include", cache: "no-store" },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "load topics");
  const value = (await res.json()) as unknown;
  if (!Array.isArray(value)) throw new Error("Trainings API returned an invalid topics response.");
  return value;
}

/** Creates a topic. */
export async function createLessonTopic(trainingId: string, sectionId: string, lessonId: string, payload: CreateTopicPayload): Promise<unknown> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/topics`,
    { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "create this topic");
  return (await res.json()) as unknown;
}

/** Updates a topic. */
export async function updateLessonTopic(
  trainingId: string,
  sectionId: string,
  lessonId: string,
  topicId: string,
  payload: UpdateTopicPayload,
): Promise<unknown> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/topics/${encodeURIComponent(topicId)}`,
    { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "update this topic");
  return (await res.json()) as unknown;
}

/** Deletes a topic. */
export async function deleteLessonTopic(trainingId: string, sectionId: string, lessonId: string, topicId: string): Promise<unknown> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/sections/${encodeURIComponent(sectionId)}/lessons/${encodeURIComponent(lessonId)}/topics/${encodeURIComponent(topicId)}`,
    { method: "DELETE", credentials: "include" },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "delete this topic");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

// ---- Assessment edit/delete ----

/** Updates an assessment — `PUT /assessments/{aid}`. */
export async function updateTrainingAssessment(trainingId: string, assessmentId: string, payload: UpdateTrainingAssessmentPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments/${encodeURIComponent(assessmentId)}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "update this assessment");
  return (await res.json()) as unknown;
}

/** Deletes an assessment — `DELETE /assessments/{aid}`. */
export async function deleteTrainingAssessment(trainingId: string, assessmentId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments/${encodeURIComponent(assessmentId)}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw await createTrainingsApiError(res, "delete this assessment");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Deletes an assessment question — `DELETE /assessments/{aid}/questions/{qid}`. */
export async function deleteAssessmentQuestion(trainingId: string, assessmentId: string, questionId: string): Promise<unknown> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/assessments/${encodeURIComponent(assessmentId)}/questions/${encodeURIComponent(questionId)}`,
    { method: "DELETE", credentials: "include" },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "delete this question");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

// ---- Live attendance GET/export ----

/** Gets attendance for a live session — `GET /live-sessions/{sid}/attendance`. */
export async function getLiveSessionAttendance(trainingId: string, sessionId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/live-sessions/${encodeURIComponent(sessionId)}/attendance`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) throw await createTrainingsApiError(res, "load live attendance");
  return (await res.json()) as unknown;
}

/** Exports attendance CSV — `GET /live-sessions/{sid}/attendance/export`. */
export async function exportLiveSessionAttendance(trainingId: string, sessionId: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/live-sessions/${encodeURIComponent(sessionId)}/attendance/export`, {
    credentials: "include",
  });
  if (!res.ok) throw await createTrainingsApiError(res, "export live attendance");
  const ct = res.headers.get("Content-Type") ?? "";
  if (!ct.includes("text/csv") && !ct.includes("octet-stream") && !ct.includes("excel")) {
    // still return blob even if content-type unexpected
  }
  return { blob: await res.blob(), filename: getAttachmentFilename(res.headers.get("Content-Disposition")) };
}

// ---- Announcements GET ----

/** Lists persisted announcements — `GET /announcements`. */
export async function listTrainingAnnouncements(trainingId: string): Promise<unknown[]> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/announcements`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load announcements");
  const value = (await res.json()) as unknown;
  if (!Array.isArray(value)) throw new Error("Trainings API returned an invalid announcements response.");
  return value;
}

// ---- Discussion threaded replies ----

/** Replies to a discussion — `POST /discussions/{did}/replies` with `{answer, is_answer?}`. */
export async function createDiscussionReply(trainingId: string, discussionId: string, payload: { answer: string; is_answer?: boolean }): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/discussions/${encodeURIComponent(discussionId)}/replies`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "reply to this discussion");
  return (await res.json()) as unknown;
}

// ---- Moderation history ----

/** Gets moderation history — `GET /trainings/{id}/moderation-history`. */
export async function getTrainingModerationHistory(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/moderation-history`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load moderation history");
  return (await res.json()) as unknown;
}

/** Gets the latest super-admin reject / request-changes note — `GET /trainings/{id}/admin-notes`. */
export async function getTrainingAdminNotes(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/admin-notes`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load the admin note");
  return (await res.json().catch(() => null)) as unknown;
}

/** Resubmits a Training after requested changes / rejection — `POST /trainings/{id}/resubmit`. */
export async function resubmitTraining(trainingId: string): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/resubmit`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "resubmit this training for approval");
  const value = (await res.json().catch(() => null)) as unknown;
  return value;
}

/** Gets training reports — `GET /trainings/{id}/reports`. */
export async function getTrainingReports(trainingId: string, params: Record<string, unknown> = {}): Promise<unknown> {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/reports${qs}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load training reports");
  return (await res.json()) as unknown;
}

/** Gets trainings report summary — `GET /trainings/reports/summary`. */
export async function getTrainingsReportSummary(): Promise<unknown> {
  const res = await fetch(`/api/v1/trainings/reports/summary`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load trainings summary");
  return (await res.json()) as unknown;
}

/** Participant dashboard — `GET /trainings/{id}/dashboards/participant`. */
export interface TrainingParticipantDashboard {
  training_id: string;
  enrolment_status: string;
  overall_percent: number;
  sections_done: number;
  total_sections: number;
  lessons_done: number;
  total_lessons: number;
  certificate_url: string | null;
  expired: boolean;
  recent_live_sessions: unknown[];
}

/** Provider dashboard — `GET /trainings/{id}/dashboards/provider`. */
export interface TrainingProviderDashboard {
  training_id: string;
  total_enrolments: number;
  by_status: Record<string, number>;
  capacity_utilization: number;
  recent_enrolments: unknown[];
}

function dashboardNumber(value: unknown): number {
  return typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : 0;
}

/** Normalizes the runtime participant dashboard payload into a stable shape. */
export function parseTrainingParticipantDashboard(raw: unknown): TrainingParticipantDashboard {
  const record = (raw ?? {}) as Record<string, unknown>;
  return {
    training_id: typeof record.training_id === "string" ? record.training_id : "",
    enrolment_status: typeof record.enrolment_status === "string" ? record.enrolment_status : "unknown",
    overall_percent: dashboardNumber(record.overall_percent),
    sections_done: dashboardNumber(record.sections_done),
    total_sections: dashboardNumber(record.total_sections),
    lessons_done: dashboardNumber(record.lessons_done),
    total_lessons: dashboardNumber(record.total_lessons),
    certificate_url: typeof record.certificate_url === "string" && record.certificate_url.trim() ? record.certificate_url : null,
    expired: record.expired === true,
    recent_live_sessions: Array.isArray(record.recent_live_sessions) ? record.recent_live_sessions : [],
  };
}

/** Normalizes the runtime provider dashboard payload into a stable shape. */
export function parseTrainingProviderDashboard(raw: unknown): TrainingProviderDashboard {
  const record = (raw ?? {}) as Record<string, unknown>;
  const byStatus: Record<string, number> = {};
  if (record.by_status && typeof record.by_status === "object" && !Array.isArray(record.by_status)) {
    for (const [key, value] of Object.entries(record.by_status as Record<string, unknown>)) {
      if (dashboardNumber(value) > 0) byStatus[key] = dashboardNumber(value);
    }
  }
  return {
    training_id: typeof record.training_id === "string" ? record.training_id : "",
    total_enrolments: dashboardNumber(record.total_enrolments),
    by_status: byStatus,
    capacity_utilization: dashboardNumber(record.capacity_utilization),
    recent_enrolments: Array.isArray(record.recent_enrolments) ? record.recent_enrolments : [],
  };
}

/** Participant dashboard — `GET /trainings/{id}/dashboards/participant`. */
export async function getTrainingParticipantDashboard(trainingId: string): Promise<TrainingParticipantDashboard> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/dashboards/participant`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load participant dashboard");
  return parseTrainingParticipantDashboard(await res.json());
}

/** Provider dashboard — `GET /trainings/{id}/dashboards/provider`. */
export async function getTrainingProviderDashboard(trainingId: string): Promise<TrainingProviderDashboard> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/dashboards/provider`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load provider dashboard");
  return parseTrainingProviderDashboard(await res.json());
}

/** Exports enrolments CSV — `GET /trainings/{id}/enrolments/export`. */
export async function exportTrainingEnrolments(trainingId: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/enrolments/export`, { credentials: "include" });
  if (!res.ok) throw await createTrainingsApiError(res, "export enrolments");
  return { blob: await res.blob(), filename: getAttachmentFilename(res.headers.get("Content-Disposition")) };
}

/** Lists reviews — `GET /trainings/{id}/reviews`. */
export async function listTrainingReviews(trainingId: string): Promise<TrainingReview[]> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/reviews`, {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) throw await createTrainingsApiError(res, "load reviews");
    return parseTrainingReviews(await res.json());
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Loading reviews timed out. Please try again.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/** Changes a Training review's moderation state through the deployed shared Reviews API. */
export async function moderateTrainingReview(reviewId: string, status: ReviewModerationStatus): Promise<void> {
  const payload = JSON.stringify({ action: status });
  const globalResponse = await fetch(`/api/v1/reviews/training/${encodeURIComponent(reviewId)}/moderate`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: payload,
  });
  if (!globalResponse.ok) throw await createTrainingsApiError(globalResponse, "update review moderation");
}

/** Lists the authenticated Enterprise's managed Training reviews and aggregate status counts. */
export async function listEnterpriseReviewsManage(params: EnterpriseTrainingReviewsParams = {}): Promise<ReviewsManageResponse> {
  const searchParams = toSearchParams({
    module: "training",
    item_id: params.trainingId,
    status: params.status === "all" ? undefined : params.status,
    page: params.page ?? 1,
    page_size: params.pageSize ?? 20,
    rating: params.rating === "all" ? undefined : params.rating,
    q: params.q?.trim().slice(0, 200) || undefined,
  });
  const response = await fetch(`/api/v1/reviews/manage?${searchParams.toString()}`, { credentials: "include", cache: "no-store" });
  if (!response.ok) throw await createTrainingsApiError(response, "load managed Training reviews");

  return parseManagedTrainingReviews(unwrapApiData(await response.json()), params.page ?? 1, params.pageSize ?? 20);
}

/** Loads Training review moderation audit entries, optionally filtered to one Training. */
export async function getTrainingReviewsAudit(trainingId?: string): Promise<TrainingReviewAuditEntry[]> {
  const searchParams = toSearchParams({ module: "training", item_id: trainingId, page: 1, page_size: 100 });
  const response = await fetch(`/api/v1/reviews/audit?${searchParams.toString()}`, { credentials: "include", cache: "no-store" });
  if (!response.ok) throw await createTrainingsApiError(response, "load review moderation history");
  const payload = unwrapApiData(await response.json());
  const rows = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.items)
      ? payload.items
      : isRecord(payload) && Array.isArray(payload.audit)
        ? payload.audit
        : null;
  if (!rows) throw new Error("Training Reviews API returned an invalid moderation audit response.");

  return rows.filter(isRecord).map((row, index) => ({
    id: typeof row.id === "string" ? row.id : `audit-${index}`,
    module: typeof row.module === "string" ? row.module : "training",
    review_id: typeof row.review_id === "string" ? row.review_id : "",
    item_id: typeof row.item_id === "string" ? row.item_id : "",
    item_name: typeof row.item_name === "string" ? row.item_name : null,
    from_status: typeof row.from_status === "string" ? row.from_status : null,
    to_status: typeof row.to_status === "string" ? row.to_status : "updated",
    actor_name: typeof row.actor_name === "string" ? row.actor_name : null,
    actor_user_id: typeof row.actor_user_id === "string" ? row.actor_user_id : null,
    actor_role: typeof row.actor_role === "string" ? row.actor_role : null,
    created_at: typeof row.created_at === "string" ? row.created_at : null,
    customer_name: typeof row.customer_name === "string" ? row.customer_name : null,
    rating: typeof row.rating === "number" && row.rating >= 1 && row.rating <= 5 ? row.rating as TrainingStarRating : null,
    comment: typeof row.comment === "string" ? row.comment : null,
    reason: typeof (row.reason ?? row.rejection_reason ?? row.moderation_reason) === "string" ? String(row.reason ?? row.rejection_reason ?? row.moderation_reason) : null,
  })).filter((entry) => entry.item_id && entry.review_id);
}

/** Permanently deletes a review — `DELETE /reviews/training/{review_id}`. */
export async function deleteTrainingReview(reviewId: string): Promise<void> {
  const res = await fetch(`/api/v1/reviews/training/${encodeURIComponent(reviewId)}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw await createTrainingsApiError(res, "delete this review");
}

// Re-export helper for filename parsing (used for cert/calendar exports).
export { getAttachmentFilename };

// ---------------------------------------------------------------------------
// Enrolment QR check-in (mirrors the events attendance contract)
// ---------------------------------------------------------------------------

/** Request body accepted by the training enrolment QR validation endpoint. */
export interface ValidateTrainingQrPayload {
  qr_code: string;
}

/** Response returned by training enrolment QR validation (read-only scan). */
export interface ValidateTrainingQrResponse {
  valid: boolean;
  enrolment_id: string;
  participant_name: string;
  participant_email: string;
  training_id: string;
  training_title: string;
  status: string;
  message: string;
}

/** Identifier accepted by the training enrolment check-in endpoint (either key, never both). */
export type CheckInTrainingParticipantPayload =
  | { enrolment_id: string; qr_code?: never }
  | { qr_code: string; enrolment_id?: never };

/** Response returned after a successful training enrolment check-in. */
export interface CheckInTrainingParticipantResponse {
  message: string;
  enrolment_id: string;
  participant_name: string;
  participant_email: string;
  status: string;
  checked_in_at: string;
}

/** Request body accepted by the training enrolment undo-check-in endpoint. */
export interface UncheckInTrainingParticipantPayload {
  enrolment_id: string;
}

/** Enrolment statuses understood by the training batch check-in preview. */
export type TrainingBatchCheckInStatus = "confirmed" | "attended" | "cancelled" | "no_show";

/** One enrolment row in the training batch check-in preview with backend eligibility. */
export interface TrainingBatchCheckInPreviewItem {
  enrolment_id: string;
  participant_name: string;
  participant_email: string;
  status: TrainingBatchCheckInStatus;
  qr_code: string | null;
  checked_in_at: string | null;
  can_check_in: boolean;
  eligibility_reason: string;
}

/** Backend-authoritative collection returned by the training batch check-in preview endpoint. */
export type TrainingBatchCheckInPreviewResponse = readonly TrainingBatchCheckInPreviewItem[];

/** One selected enrolment supplied to the training batch check-in endpoint. */
export interface TrainingBatchCheckInParticipantPayload {
  enrolment_id?: string;
  qr_code?: string;
}

/** Request body accepted by the training batch check-in endpoint. */
export interface BatchCheckInTrainingParticipantsPayload {
  participants: readonly TrainingBatchCheckInParticipantPayload[];
}

/** One backend result returned for an enrolment in a batch check-in operation. */
export interface TrainingBatchCheckInResult {
  enrolment_id: string;
  participant_name: string;
  status: string;
  checked_in_at: string | null;
  message: string;
}

/** Summary returned by a training batch check-in, including partial-success results. */
export interface TrainingBatchCheckInResponse {
  total: number;
  succeeded: number;
  failed: number;
  results: readonly TrainingBatchCheckInResult[];
}

/** Attendance status accepted and returned by the lesson attendance API. */
export type LessonAttendanceStatus = "attended" | "absent" | "not_marked";

/** User metadata for the latest lesson attendance update. */
export interface LessonAttendanceMarkedBy {
  id?: string | null;
  name?: string | null;
  email?: string | null;
}

/** One enrolled participant's attendance record for a lesson. */
export interface LessonAttendanceParticipant {
  enrolment_id: string;
  participant_name: string;
  participant_email: string;
  enrolment_status: string;
  status: LessonAttendanceStatus;
  marked_by?: LessonAttendanceMarkedBy | null;
  marked_at?: string | null;
}

/** Roster returned by GET/POST `/lessons/{lesson_id}/attendance/roster`. */
export interface LessonAttendanceRosterResponse {
  training_id: string;
  lesson_id: string;
  lesson_title?: string | null;
  lesson_type?: string | null;
  participants: readonly LessonAttendanceParticipant[];
}

/** One participant attendance update in a lesson roster batch. */
export interface LessonAttendanceMarkItem {
  enrolment_id: string;
  status: LessonAttendanceStatus;
}

/** Request body for batch lesson attendance updates. */
export interface LessonAttendanceBatchRequest {
  records: readonly LessonAttendanceMarkItem[];
}

/** Request body for QR check-in against a selected lesson. */
export interface LessonQrCheckInRequest {
  qr_code: string;
}

/** Result of marking lesson attendance from a participant QR scan. */
export interface LessonQrCheckInResponse {
  enrolment_id: string;
  participant_name: string;
  participant_email: string;
  enrolment_status: string;
  status: LessonAttendanceStatus;
  marked_by?: LessonAttendanceMarkedBy | null;
  marked_at?: string | null;
  result: "marked" | "already_attended";
  message?: string;
}

function isValidateTrainingQrResponse(value: unknown): value is ValidateTrainingQrResponse {
  return isRecord(value) &&
    typeof value.valid === "boolean" &&
    typeof value.enrolment_id === "string" &&
    typeof value.participant_name === "string" &&
    typeof value.participant_email === "string" &&
    typeof value.training_id === "string" &&
    typeof value.training_title === "string" &&
    typeof value.status === "string" &&
    typeof value.message === "string";
}

function isCheckInTrainingParticipantResponse(value: unknown): value is CheckInTrainingParticipantResponse {
  return isRecord(value) &&
    typeof value.message === "string" &&
    typeof value.enrolment_id === "string" &&
    typeof value.participant_name === "string" &&
    typeof value.participant_email === "string" &&
    typeof value.status === "string" &&
    typeof value.checked_in_at === "string";
}

function isTrainingBatchCheckInStatus(value: unknown): value is TrainingBatchCheckInStatus {
  return value === "confirmed" || value === "attended" || value === "cancelled" || value === "no_show";
}

function isTrainingBatchCheckInPreviewItem(value: unknown): value is TrainingBatchCheckInPreviewItem {
  return isRecord(value) &&
    typeof value.enrolment_id === "string" &&
    typeof value.participant_name === "string" &&
    typeof value.participant_email === "string" &&
    isTrainingBatchCheckInStatus(value.status) &&
    (value.qr_code === null || typeof value.qr_code === "string") &&
    (value.checked_in_at === null || typeof value.checked_in_at === "string") &&
    typeof value.can_check_in === "boolean" &&
    typeof value.eligibility_reason === "string";
}

function parseTrainingBatchCheckInPreviewResponse(value: unknown): TrainingBatchCheckInPreviewResponse {
  if (!Array.isArray(value) || !value.every(isTrainingBatchCheckInPreviewItem)) {
    throw new Error("Trainings API returned an invalid batch check-in preview response.");
  }
  return value;
}

function isTrainingBatchCheckInResult(value: unknown): value is TrainingBatchCheckInResult {
  return isRecord(value) &&
    typeof value.enrolment_id === "string" &&
    typeof value.participant_name === "string" &&
    typeof value.status === "string" &&
    (value.checked_in_at === null || typeof value.checked_in_at === "string") &&
    typeof value.message === "string";
}

function isTrainingBatchCheckInResponse(value: unknown): value is TrainingBatchCheckInResponse {
  return isRecord(value) &&
    typeof value.total === "number" && Number.isFinite(value.total) &&
    typeof value.succeeded === "number" && Number.isFinite(value.succeeded) &&
    typeof value.failed === "number" && Number.isFinite(value.failed) &&
    Array.isArray(value.results) && value.results.every(isTrainingBatchCheckInResult);
}

function isLessonAttendanceStatus(value: unknown): value is LessonAttendanceStatus {
  return value === "attended" || value === "absent" || value === "not_marked";
}

function isLessonAttendanceMarkedBy(value: unknown): value is LessonAttendanceMarkedBy {
  return isRecord(value) &&
    (value.id === undefined || value.id === null || typeof value.id === "string") &&
    (value.name === undefined || value.name === null || typeof value.name === "string") &&
    (value.email === undefined || value.email === null || typeof value.email === "string");
}

function isLessonAttendanceParticipant(value: unknown): value is LessonAttendanceParticipant {
  return isRecord(value) &&
    typeof value.enrolment_id === "string" &&
    typeof value.participant_name === "string" &&
    typeof value.participant_email === "string" &&
    typeof value.enrolment_status === "string" &&
    isLessonAttendanceStatus(value.status) &&
    (value.marked_by === undefined || value.marked_by === null || isLessonAttendanceMarkedBy(value.marked_by)) &&
    (value.marked_at === undefined || value.marked_at === null || typeof value.marked_at === "string");
}

function isLessonAttendanceRosterResponse(value: unknown): value is LessonAttendanceRosterResponse {
  return isRecord(value) &&
    typeof value.training_id === "string" &&
    typeof value.lesson_id === "string" &&
    (value.lesson_title === undefined || value.lesson_title === null || typeof value.lesson_title === "string") &&
    (value.lesson_type === undefined || value.lesson_type === null || typeof value.lesson_type === "string") &&
    Array.isArray(value.participants) &&
    value.participants.every(isLessonAttendanceParticipant);
}

function isLessonQrCheckInResponse(value: unknown): value is LessonQrCheckInResponse {
  return isRecord(value) &&
    typeof value.enrolment_id === "string" &&
    typeof value.participant_name === "string" &&
    typeof value.participant_email === "string" &&
    typeof value.enrolment_status === "string" &&
    isLessonAttendanceStatus(value.status) &&
    (value.marked_by === undefined || value.marked_by === null || isLessonAttendanceMarkedBy(value.marked_by)) &&
    (value.marked_at === undefined || value.marked_at === null || typeof value.marked_at === "string") &&
    (value.result === "marked" || value.result === "already_attended") &&
    (value.message === undefined || typeof value.message === "string");
}

/** Validates a backend-issued enrolment QR code without changing attendance state. */
export async function validateTrainingQr(trainingId: string, payload: ValidateTrainingQrPayload): Promise<ValidateTrainingQrResponse> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/enrolments/validate-qr`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "validate this enrolment QR code");
  const value = (await res.json()) as unknown;
  if (!isValidateTrainingQrResponse(value)) throw new Error("Trainings API returned an invalid QR validation response.");
  return value;
}

/** Checks in one eligible enrolment by enrolment id or QR code (idempotent on re-scan). */
export async function checkInTrainingParticipant(trainingId: string, payload: CheckInTrainingParticipantPayload): Promise<CheckInTrainingParticipantResponse> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/enrolments/check-in`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "check in this participant");
  const value = (await res.json()) as unknown;
  if (!isCheckInTrainingParticipantResponse(value)) throw new Error("Trainings API returned an invalid check-in response.");
  return value;
}

/** Loads the enrolled participants and current statuses for one lesson. */
export async function getLessonAttendanceRoster(trainingId: string, lessonId: string): Promise<LessonAttendanceRosterResponse> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/lessons/${encodeURIComponent(lessonId)}/attendance/roster`,
    { credentials: "include", cache: "no-store" },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "load lesson attendance");
  const value = (await res.json()) as unknown;
  if (!isLessonAttendanceRosterResponse(value)) throw new Error("Trainings API returned an invalid lesson attendance roster.");
  return value;
}

/** Saves changed attendance statuses for one lesson in a single batch. */
export async function saveLessonAttendanceRoster(
  trainingId: string,
  lessonId: string,
  payload: LessonAttendanceBatchRequest,
): Promise<LessonAttendanceRosterResponse> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/lessons/${encodeURIComponent(lessonId)}/attendance/roster`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "save lesson attendance");
  const value = (await res.json()) as unknown;
  if (!isLessonAttendanceRosterResponse(value)) throw new Error("Trainings API returned an invalid lesson attendance roster.");
  return value;
}

/** Scans an enrolment QR and marks that participant attended for the selected lesson. */
export async function scanLessonAttendanceQr(
  trainingId: string,
  lessonId: string,
  payload: LessonQrCheckInRequest,
): Promise<LessonQrCheckInResponse> {
  const res = await fetch(
    `${trainingsBasePath}${encodeURIComponent(trainingId)}/lessons/${encodeURIComponent(lessonId)}/attendance/scan`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) throw await createTrainingsApiError(res, "check in this participant for the lesson");
  const value = (await res.json()) as unknown;
  if (!isLessonQrCheckInResponse(value)) throw new Error("Trainings API returned an invalid lesson QR check-in response.");
  return value;
}

/** Reverses one enrolment check-in. */
export async function uncheckInTrainingParticipant(trainingId: string, payload: UncheckInTrainingParticipantPayload): Promise<unknown> {
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/enrolments/uncheck-in`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "undo this participant check-in");
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Loads selectable enrolments using the backend batch check-in eligibility rules. */
export async function getTrainingBatchCheckInPreview(trainingId: string, status?: TrainingBatchCheckInStatus): Promise<TrainingBatchCheckInPreviewResponse> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/enrolments/check-in-preview${qs}`, { credentials: "include", cache: "no-store" });
  if (!res.ok) throw await createTrainingsApiError(res, "load batch check-in participants");
  return parseTrainingBatchCheckInPreviewResponse(await res.json());
}

/** Checks in a non-empty set of enrolments in one backend operation. */
export async function batchCheckInTrainingParticipants(trainingId: string, payload: BatchCheckInTrainingParticipantsPayload): Promise<TrainingBatchCheckInResponse> {
  if (payload.participants.length === 0) throw new Error("Select at least one eligible participant before batch check-in.");
  const res = await fetch(`${trainingsBasePath}${encodeURIComponent(trainingId)}/batch-check-in`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await createTrainingsApiError(res, "check in the selected participants");
  const value = (await res.json()) as unknown;
  if (!isTrainingBatchCheckInResponse(value)) throw new Error("Trainings API returned an invalid batch check-in response.");
  return value;
}
