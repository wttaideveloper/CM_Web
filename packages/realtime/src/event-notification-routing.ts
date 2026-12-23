import type { RealtimeNotification } from "./types.ts";
import {
  buildProviderServiceBookingNotificationTarget,
  buildServiceBookingNotificationTarget,
  isServiceBookingNotification,
} from "./service-booking-notification-formatting.ts";

const enterpriseEventTypes = new Set(["event_approved", "event_rejected", "event_changes_requested"]);
const platformEventTypes = new Set(["event_submitted"]);
const platformTrainingTypes = new Set([
  "training_submitted",
  "training_submitted_for_approval",
  "training_submission",
  "training_approval_requested",
]);
const platformEbookTypes = new Set([
  "ebook_submitted",
  "ebook_submission",
  "ebook_submitted_for_approval",
  "ebook_approval_requested",
]);
/** Lifecycle events whose post no longer has a useful Enterprise details screen. */
const enterpriseBlogListTypes = new Set([
  "blog_unpublished",
  "blog_post_unpublished",
  "blog_deleted",
  "blog_post_deleted",
]);
const blogModerationTypes = new Set([
  "blog_comment_held",
  "blog_comment_held_for_review",
  "blog_comment_reported",
  "blog_comment_reported_by_customer",
  "blog_comment_review_requested",
  "blog_comment_ea_review_requested",
  "blog_comment_removed_by_ai",
]);

const blogWorkflowTypes = new Set([
  "blog_submitted",
  "blog_submitted_for_approval",
  "blog_post_submitted",
  "blog_post_submitted_for_approval",
  "blog_submission",
  "blog_approval_requested",
  "blog_post_approval_requested",
  "blog_approved",
  "blog_post_approved",
  "blog_published",
  "blog_post_published",
  "blog_rejected",
  "blog_post_rejected",
  "blog_changes_requested",
  "blog_post_changes_requested",
  "blog_revision_requested",
  "blog_needs_revision",
  "blog_unpublished",
  "blog_post_unpublished",
  "blog_deleted",
  "blog_post_deleted",
]);
const eventRegistrationTypes = new Set([
  "event_registration",
  "event_registered",
  "event_registration_created",
  "event_registration_accepted",
  "event_registration_confirmed",
  "event_enrollment",
  "event_enrolled",
  "event_enrollment_created",
  "event_enrolment_accepted",
  "event_enrolment",
  "event_enrolment_created",
  "event_booking_created",
  "event_ticket_purchased",
]);
const eventFeedbackTypes = new Set(["event_feedback", "event_feedback_submitted"]);
const providerApplicationTypes = new Set([
  "provider_application_submitted",
  "provider_application_changes_requested",
  "provider_application_rejected",
  "provider_application_suspended",
  "provider_application_reinstated",
  "provider_credential_expiring",
  "provider_portal_access_ready",
  "provider_portal_access_failed",
  "provider_application_approved",
  "provider_application_queued",
  "provider_credential_expiring_admin",
]);
const eventDiscussionTypes = new Set([
  "event_discussion",
  "event_discussion_new",
  "event_discussion_created",
  "event_discussion_reply",
  "event_discussion_reply_created",
  "event_discussion_new_reply",
  "event_discussion_announcement",
  "event_discussion_admin_announcement",
  "event_discussion_message_approved",
  "event_discussion_approved",
  "event_discussion_message_deleted",
  "event_discussion_rejected",
  "event_discussion_not_approved",
  "event_discussion_flagged",
  "event_discussion_flagged_for_review",
  "event_discussion_moderation_required",
  "event_discussion_pending_review",
  "event_discussion_unread_reply",
  "event_discussion_unread_reply_nudge",
  "event_discussion_pending_nudge",
]);
const trainingDiscussionTypes = new Set(["training_question_posted", "training_discussion_new", "training_new_discussion", "training_question"]);
const reviewSubmissionTypes = new Set([
  "review_submitted",
  "training_review_submitted",
  "event_review_submitted",
  "product_review_submitted",
  "service_review_submitted",
  "product_review_published",
  "service_review_published",
]);
const reviewModerationTypes = new Set([
  "review_moderated",
  "review_approved",
  "review_pending",
  "review_rejected",
  "review_deleted",
  "training_review_moderated",
  "event_review_moderated",
  "training_review_pending",
  "event_review_pending",
  "training_review_rejected",
  "event_review_rejected",
  "training_review_deleted",
  "event_review_deleted",
  "product_review_approved",
  "service_review_approved",
  "product_review_moderated",
  "service_review_moderated",
  "product_review_pending",
  "service_review_pending",
  "product_review_rejected",
  "service_review_rejected",
  "product_review_deleted",
  "service_review_deleted",
]);
const enterpriseTrainingTypes = new Set([
  "training_approved",
  "training_published",
  "training_submitted",
  "training_rejected",
  "training_changes_requested",
  "training_needs_revision",
  "training_revision_requested",
  "training_enrolled",
  "training_enrolment",
  "training_enrollment",
  "training_enrolment_created",
  "training_enrollment_created",
  "training_enrolment_submitted",
  "training_enrollment_submitted",
  "training_enrolment_requested",
  "training_enrollment_requested",
  "training_enrollment_application",
  "training_enrolment_application",
  "training_application_submitted",
  "training_application_created",
  "enrolment_application_created",
  "enrollment_application_created",
  "training_enrolment_approved",
  "training_enrollment_accepted",
  "training_enrollment_rejected",
  "training_enrolment_accepted",
  "training_enrolment_rejected",
  "training_order_created",
  "enrolment_created",
  "enrollment_created",
]);
const trainingEnrollmentTypes = new Set([
  "training_enrolled",
  "training_enrolment",
  "training_enrollment",
  "training_enrolment_created",
  "training_enrollment_created",
  "training_enrolment_submitted",
  "training_enrollment_submitted",
  "training_enrolment_requested",
  "training_enrollment_requested",
  "training_enrollment_application",
  "training_enrolment_application",
  "training_application_submitted",
  "training_application_created",
  "enrolment_application_created",
  "enrollment_application_created",
  "training_enrolment_approved",
  "training_enrollment_accepted",
  "training_enrollment_rejected",
  "training_enrolment_accepted",
  "training_enrolment_rejected",
  "training_order_created",
  "enrolment_created",
  "enrollment_created",
]);

const orderNotificationTypes = new Set([
  "order_placed",
  "order_created",
  "product_order_created",
  "order_cancellation_requested",
  "product_order_cancellation_requested",
  "order_refund_requested",
  "product_order_refund_requested",
]);

function readNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}
function recordValue(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function notificationData(notification: NotificationRouteInput): Record<string, unknown> {
  const metadata = recordValue(notification.metadata);
  const data = recordValue(notification.data);
  return {
    ...recordValue(metadata.metadata),
    ...recordValue(metadata.data),
    ...recordValue(metadata.payload),
    ...metadata,
    ...recordValue(data.metadata),
    ...recordValue(data.data),
    ...recordValue(data.payload),
    ...data,
  };
}

type NotificationRouteInput = Pick<RealtimeNotification, "notification_type" | "data"> & {
  category?: string;
  metadata?: Record<string, unknown>;
  title?: string;
  body?: string;
  entity_type?: string | null;
  entity_id?: string | null;
  booking_id?: string | null;
};

function eventIdForRoute(notification: NotificationRouteInput): string | null {
  const data = notificationData(notification);
  const direct = readNonEmptyString(data.event_id) ?? readNonEmptyString(data.eventId) ?? readNonEmptyString(data.item_id) ?? readNonEmptyString(data.itemId);
  if (direct) return direct;

  const nestedEvent = recordValue(data.event);
  const nested = readNonEmptyString(nestedEvent.id)
    ?? readNonEmptyString(nestedEvent.event_id)
    ?? readNonEmptyString(nestedEvent.eventId);
  if (nested) return nested;

  const entityType = (readNonEmptyString(data.entity_type) ?? readNonEmptyString(data.module) ?? readNonEmptyString(data.item_type))?.toLocaleLowerCase();
  if (["event", "events"].includes(entityType ?? "")) return readNonEmptyString(data.entity_id);
  if (entityType === "review" && (readNonEmptyString(data.module)?.toLocaleLowerCase() === "event" || readNonEmptyString(data.item_type)?.toLocaleLowerCase() === "event")) {
    return readNonEmptyString(data.entity_id);
  }
  return null;
}

function trainingIdForRoute(notification: NotificationRouteInput): string | null {
  const data = notificationData(notification);
  const direct = readNonEmptyString(data.training_id) ?? readNonEmptyString(data.trainingId) ?? readNonEmptyString(data.item_id) ?? readNonEmptyString(data.itemId);
  if (direct) return direct;
  const nestedTraining = recordValue(data.training);
  const nested = readNonEmptyString(nestedTraining.id)
    ?? readNonEmptyString(nestedTraining.training_id)
    ?? readNonEmptyString(nestedTraining.trainingId);
  if (nested) return nested;
  const entityType = (readNonEmptyString(data.entity_type) ?? readNonEmptyString(data.module) ?? readNonEmptyString(data.item_type))?.toLocaleLowerCase();
  if (["training", "trainings", "course"].includes(entityType ?? "")) return readNonEmptyString(data.entity_id);
  if (entityType === "review" && (["training", "trainings", "course"].includes(readNonEmptyString(data.module)?.toLocaleLowerCase() ?? "") || ["training", "trainings", "course"].includes(readNonEmptyString(data.item_type)?.toLocaleLowerCase() ?? ""))) {
    return readNonEmptyString(data.entity_id);
  }
  return null;
}

/** Extracts the post id from a backend CMS deep link such as `/enterprise/cms/posts/{id}`. */
function blogPostIdFromDeepLink(deepLink: string | null, prefix: string): string | null {
  if (!deepLink?.startsWith(prefix)) return null;
  const id = deepLink.slice(prefix.length).split(/[?#]/)[0]?.trim().replace(/\/+$/, "");
  return id ? id : null;
}

/** Enterprise Blog decisions always open the canonical post-details route. */
function enterpriseBlogPostRoute(postId: string): string {
  return `/admin/my-blogs/${encodeURIComponent(postId)}`;
}

/** Normalises legacy producer links (`/admin/my-blogs?edit=<id>`) to the details route. */
function legacyEnterpriseBlogEditId(deepLink: string | null): string | null {
  if (!deepLink?.startsWith("/admin/my-blogs?")) return null;
  try {
    const id = new URL(deepLink, "http://localhost").searchParams.get("edit")?.trim();
    return id ? id : null;
  } catch {
    return null;
  }
}

function blogIdForRoute(notification: NotificationRouteInput): string | null {
  const data = notificationData(notification);
  const direct = readNonEmptyString(data.blog_id)
    ?? readNonEmptyString(data.blogId)
    ?? readNonEmptyString(data.blog_post_id)
    ?? readNonEmptyString(data.blogPostId)
    ?? readNonEmptyString(data.post_id)
    ?? readNonEmptyString(data.postId)
    ?? readNonEmptyString(data.item_id)
    ?? readNonEmptyString(data.itemId);
  if (direct) return direct;
  const blog = recordValue(data.blog ?? data.post ?? data.blog_post);
  const nested = readNonEmptyString(blog.id)
    ?? readNonEmptyString(blog.blog_id)
    ?? readNonEmptyString(blog.blog_post_id)
    ?? readNonEmptyString(blog.post_id);
  if (nested) return nested;
  const entityType = (readNonEmptyString(data.entity_type) ?? readNonEmptyString(data.module) ?? readNonEmptyString(data.item_type))?.toLocaleLowerCase();
  if (["blog", "blogs", "blog_post", "post"].includes(entityType ?? "")) return readNonEmptyString(data.entity_id);
  return null;
}

function reviewModuleForRoute(notification: NotificationRouteInput, eventName: string): "event" | "training" | "product" | "service" | null {
  const data = notificationData(notification);
  const explicitModule = (
    readNonEmptyString(data.module)
    ?? readNonEmptyString(data.item_type)
    ?? readNonEmptyString(data.module_type)
  )?.toLocaleLowerCase();

  if (explicitModule === "event" || explicitModule === "events") return "event";
  if (explicitModule === "training" || explicitModule === "trainings" || explicitModule === "course") return "training";
  if (explicitModule === "product" || explicitModule === "products") return "product";
  if (explicitModule === "service" || explicitModule === "services") return "service";

  const entityType = (
    readNonEmptyString(data.entity_type)
    ?? readNonEmptyString(data.entityType)
  )?.toLocaleLowerCase();

  if (entityType === "event" || entityType === "events") return "event";
  if (entityType === "training" || entityType === "trainings" || entityType === "course") return "training";
  if (entityType === "product" || entityType === "products") return "product";
  if (entityType === "service" || entityType === "services") return "service";

  if (readNonEmptyString(data.event_id) || readNonEmptyString(data.eventId)) return "event";
  if (readNonEmptyString(data.training_id) || readNonEmptyString(data.trainingId)) return "training";
  if (readNonEmptyString(data.product_id) || readNonEmptyString(data.productId)) return "product";
  if (readNonEmptyString(data.service_id) || readNonEmptyString(data.serviceId)) return "service";

  const text = `${notification.title ?? ""} ${notification.body ?? ""} ${eventName}`.toLocaleLowerCase();
  if (text.includes("event")) return "event";
  if (text.includes("product")) return "product";
  if (text.includes("service")) return "service";
  if (text.includes("training") || text.includes("course")) return "training";

  return null;
}

function reviewItemIdForModule(notification: NotificationRouteInput, module: "event" | "training" | "product" | "service"): string | null {
  const data = notificationData(notification);
  if (module === "event") return eventIdForRoute(notification);
  if (module === "training") return trainingIdForRoute(notification);
  const direct = readNonEmptyString(data[`${module}_id`]) ?? readNonEmptyString(data[`${module}Id`]) ?? readNonEmptyString(data.item_id) ?? readNonEmptyString(data.itemId) ?? readNonEmptyString(data.entity_id);
  if (direct) return direct;
  const item = recordValue(data[module]);
  return readNonEmptyString(item.id) ?? readNonEmptyString(item[`${module}_id`]);
}

function resolveNotificationEventName(notification: NotificationRouteInput): string {
  const data = notificationData(notification);
  const candidates = [
    readNonEmptyString(notification.notification_type),
    readNonEmptyString(data.notification_type),
    readNonEmptyString(data.type),
    readNonEmptyString(notification.category),
    readNonEmptyString(data.category),
  ].filter((candidate): candidate is string => candidate !== null);
  const knownType = candidates.find((candidate) => {
    const normalizedCandidate = candidate.toLocaleLowerCase();
    return platformEventTypes.has(normalizedCandidate)
      || enterpriseEventTypes.has(normalizedCandidate)
      || enterpriseTrainingTypes.has(normalizedCandidate)
      || platformTrainingTypes.has(normalizedCandidate)
      || platformEbookTypes.has(normalizedCandidate)
      || blogWorkflowTypes.has(normalizedCandidate)
      || eventRegistrationTypes.has(normalizedCandidate)
      || eventFeedbackTypes.has(normalizedCandidate)
      || eventDiscussionTypes.has(normalizedCandidate)
      || trainingDiscussionTypes.has(normalizedCandidate)
      || reviewSubmissionTypes.has(normalizedCandidate)
      || reviewModerationTypes.has(normalizedCandidate)
      || orderNotificationTypes.has(normalizedCandidate)
      || providerApplicationTypes.has(normalizedCandidate)
      || blogModerationTypes.has(normalizedCandidate)
      || normalizedCandidate in PLATFORM_COMMERCE_NOTIFICATION_ROUTES
      || normalizedCandidate in ENTERPRISE_COMMERCE_NOTIFICATION_ROUTES;
  });
  if (knownType) return knownType.toLocaleLowerCase();

  const text = `${candidates.join(" ")} ${notification.title ?? ""} ${notification.body ?? ""}`.toLocaleLowerCase();
  const entityType = readNonEmptyString(data.entity_type)?.toLocaleLowerCase();
  if (entityType === "event" && /\b(discussion|reply|flagged|announcement)\b/.test(text)) {
    if (text.includes("flagged") || text.includes("review")) return "event_discussion_flagged";
    if (text.includes("announcement")) return "event_discussion_announcement";
    if (text.includes("reply")) return "event_discussion_reply";
    return "event_discussion_new";
  }
  if (/review.*(moder|delet)|(?:moder|delet).*review/.test(text)) return text.includes("delet") ? "review_deleted" : "review_moderated";
  if (entityType === "training" && /\b(enrol|enroll|registration|registered|booking|booked)\w*\b/.test(text)) return "training_enrollment";
  if (entityType === "event" && /\b(enrol|enroll|registration|registered|booking|booked|ticket)\w*\b/.test(text)) return "event_registration";
  if (/\btraining\b/.test(text) && /\b(submitted|submission|approval requested)\b/.test(text)) return "training_submitted";
  if (/\bevent\b/.test(text) && /\b(submitted|submission|approval requested)\b/.test(text)) return "event_submitted";
  if (/\bebook\b/.test(text) && /\b(submitted|submission|approval requested|waiting for approval|sent for approval|needs approval|pending approval)\b/.test(text)) return "ebook_submitted";
  if (/\bblog\b/.test(text) && /\bchanges? requested\b/.test(text)) return "blog_changes_requested";
  if (/\bblog\b/.test(text) && /\b(rejected|denied)\b/.test(text)) return "blog_rejected";
  if (/\bblog\b/.test(text) && /\bapproved\b/.test(text)) return "blog_approved";
  if (/\b(blog|news|article|post)\b/.test(text) && /\b(submitted|submission|approval requested|waiting for approval|needs approval|pending approval)\b/.test(text)) return "blog_submitted";
  if (["blog", "blogs", "news", "article", "articles", "post", "posts"].includes(entityType ?? "") && /\b(submitted|submission|approval requested|waiting for approval|needs approval|pending approval)\b/.test(text)) return "blog_submitted";
  if (/\btraining\b/.test(text) && /\b(enrol|enroll|registration|registered|booking|booked)\w*\b/.test(text)) return "training_enrollment";
  if (/\bevent\b/.test(text) && /\b(enrol|enroll|registration|registered|booking|booked|ticket)\w*\b/.test(text)) return "event_registration";
  if (/\btraining\b/.test(text)) return "training_notification";
  return (candidates[0] ?? "unknown").toLocaleLowerCase();
}

/** Returns a module-specific title for review moderation notifications. */
export function formatReviewModerationNotificationTitle(notification: NotificationRouteInput): string | null {
  const eventName = resolveNotificationEventName(notification);
  if (!reviewModerationTypes.has(eventName)) return null;

  const module = reviewModuleForRoute(notification, eventName);
  if (!module) return null;

  const data = notificationData(notification);
  const action = (readNonEmptyString(data.action) ?? readNonEmptyString(data.new_status) ?? "").toLocaleLowerCase();
  const isDeleted = eventName.includes("deleted") || action === "deleted";
  const moduleLabel = module === "event" ? "Event" : module === "training" ? "Training" : module === "product" ? "Product" : "Service";
  return `${moduleLabel} review ${isDeleted ? "deleted" : "updated"}`;
}

/** Extracts safe actor, action, and item details from review moderation notifications. */
export function formatReviewModerationNotificationDetails(
  notification: NotificationRouteInput,
): { actorName: string | null; actorRole: string | null; action: string | null; itemName: string | null; itemType: "Training" | "Event" | "Product" | "Service" | null } {
  const eventName = resolveNotificationEventName(notification);
  if (!reviewModerationTypes.has(eventName)) {
    return { actorName: null, actorRole: null, action: null, itemName: null, itemType: null };
  }

  const data = notificationData(notification);
  const module = reviewModuleForRoute(notification, eventName);
  const actorNameValue = readNonEmptyString(data.actor_name) ?? readNonEmptyString(data.actorName);
  const actorName = actorNameValue && !actorNameValue.includes("@") ? actorNameValue : null;
  const rawRole = (readNonEmptyString(data.actor_role) ?? readNonEmptyString(data.actorRole))?.toLocaleLowerCase().replace(/[\s-]+/g, "_");
  const actorRole = rawRole?.includes("super_admin") || rawRole?.includes("platform_admin") ? "Super Admin"
    : rawRole?.includes("provider") ? "Provider"
      : rawRole?.includes("admin") ? "Enterprise Admin"
        : null;
  const action = readNonEmptyString(data.action)
    ?? readNonEmptyString(data.new_status)
    ?? readNonEmptyString(data.to_status);
  const itemName = [data.item_name, data.training_name, data.event_name, data.product_name, data.service_name, data.item_title, data.training_title, data.event_title, data.product_title, data.service_title]
    .map(readNonEmptyString)
    .find((value): value is string => value !== null) ?? null;

  return { actorName, actorRole, action, itemName, itemType: module === "training" ? "Training" : module === "event" ? "Event" : module === "product" ? "Product" : module === "service" ? "Service" : null };
}

/** Resolves an Event or Training workflow notification to its relevant Web screen. */
const PLATFORM_COMMERCE_NOTIFICATION_ROUTES: Record<string, string> = {
  gateway_disconnected: "/commerce/payment-settings",
  gateway_connection_failed: "/commerce/payment-settings",
  payment_gateway_disconnected: "/commerce/payment-settings",
  payment_gateway_connection_failed: "/commerce/payment-settings",
  payment_gateway_restored: "/commerce/payment-settings",
  payment_review_required: "/commerce/transactions",
  payment_under_review: "/commerce/transactions",
  refund_escalated: "/commerce/refunds",
  tax_rule_updated: "/commerce/tax",
  settlement_completed: "/commerce/settlements",
};

const ENTERPRISE_COMMERCE_NOTIFICATION_ROUTES: Record<string, string> = {
  payment_received: "/admin/finance/payments",
  payment_review_required: "/admin/finance/payments",
  payment_under_review: "/admin/finance/payments",
  settlement_completed: "/admin/finance/settlements",
  refund_requested: "/admin/finance/refunds",
};

function resolveCommerceNotificationTarget(eventName: string, scope: "enterprise" | "provider" | "platform"): string | null {
  if (scope === "provider") return null;
  const key = eventName.toLocaleLowerCase();
  const routes = scope === "platform" ? PLATFORM_COMMERCE_NOTIFICATION_ROUTES : ENTERPRISE_COMMERCE_NOTIFICATION_ROUTES;
  return routes[key] ?? null;
}

export function resolveNotificationTarget(
  notification: NotificationRouteInput,
  scope: "enterprise" | "provider" | "platform",
): string | null {
  const eventName = resolveNotificationEventName(notification);
  if (providerApplicationTypes.has(eventName)) {
    const data = notificationData(notification);
    if (
      scope === "platform" &&
      eventName === "provider_portal_access_failed"
    ) {
      const applicationId =
        readNonEmptyString(data.application_id) ??
        readNonEmptyString(data.entity_id);
      return applicationId
        ? `/physician-applications/${encodeURIComponent(applicationId)}`
        : null;
    }
    if (
      scope === "provider" &&
      (eventName === "provider_portal_access_ready" ||
        eventName === "provider_portal_access_failed")
    ) {
      return "/onboarding/individual";
    }
    if (
      scope === "platform" &&
      eventName === "provider_application_queued" &&
      readNonEmptyString(data.entity_type)?.toLocaleLowerCase() ===
        "provider_application"
    ) {
      const applicationId =
        readNonEmptyString(data.application_id) ??
        readNonEmptyString(data.entity_id);
      return applicationId
        ? `/physician-applications/${encodeURIComponent(applicationId)}`
        : null;
    }
    if (
      scope === "platform" &&
      (eventName === "provider_credential_expiring" ||
        eventName === "provider_credential_expiring_admin")
    ) {
      const applicationId =
        readNonEmptyString(data.application_id) ??
        readNonEmptyString(data.entity_id);
      return applicationId
        ? `/physician-applications/${encodeURIComponent(applicationId)}`
        : "/physician-applications";
    }
    if (scope === "platform") return null;
    return eventName === "provider_application_approved" &&
      readNonEmptyString(data.portal_access)?.toLocaleLowerCase() === "active"
      ? "/admin/services/create"
      : "/onboarding/individual";
  }
  const commerceTarget = resolveCommerceNotificationTarget(eventName, scope);
  if (commerceTarget) return commerceTarget;
  if (isServiceBookingNotification(notification)) {
    if (scope === "provider") return buildProviderServiceBookingNotificationTarget(notification);
    if (scope === "enterprise") return buildServiceBookingNotificationTarget(notification);
    return null;
  }
  if (orderNotificationTypes.has(eventName)) {
    const data = notificationData(notification);
    const orderId = data.order_id || data.orderId || data.item_id;
    const prefix = scope === "platform" ? "/products/orders" : "/admin/products/orders";
    return `${prefix}${orderId ? `?order_id=${encodeURIComponent(String(orderId))}` : ""}`;
  }
  if (blogWorkflowTypes.has(eventName)) {
    const data = notificationData(notification);
    const rawDeepLink = readNonEmptyString(data.deep_link) ?? readNonEmptyString(data.target_url);

    // Backend links point at the API's own CMS screens; map them to this app's real routes.
    // Legacy producer edit links are normalised so every decision opens Post Details with feedback.
    const enterprisePostId = blogPostIdFromDeepLink(rawDeepLink, "/enterprise/cms/posts/")
      ?? legacyEnterpriseBlogEditId(rawDeepLink);
    if (enterprisePostId) return enterpriseBlogPostRoute(enterprisePostId);
    const platformPostId = blogPostIdFromDeepLink(rawDeepLink, "/admin/cms/posts/");
    if (platformPostId) return `/blog-approval-queue?post_id=${encodeURIComponent(platformPostId)}`;

    if (rawDeepLink && rawDeepLink.startsWith("/")) return rawDeepLink;
  }
  if (scope === "platform") {
    if (eventName.toLocaleLowerCase() === "event_submitted") return "/approval-queue?type=events";
    if (eventFeedbackTypes.has(eventName)) {
      const eventId = eventIdForRoute(notification);
      return eventId ? `/events?view=reviews&item_id=${encodeURIComponent(eventId)}&subview=feedback` : null;
    }
    if (eventDiscussionTypes.has(eventName) || eventName.startsWith("event_discussion")) {
      const data = notificationData(notification);
      const deepLink = readNonEmptyString(data.deep_link) ?? readNonEmptyString(data.target_url);
      if (deepLink && deepLink.startsWith("/")) return deepLink;
      const eventId = eventIdForRoute(notification);
      const messageId = readNonEmptyString(data.message_id) ?? readNonEmptyString(data.messageId) ?? readNonEmptyString(data.discussion_id) ?? readNonEmptyString(data.item_id);
      return eventId ? `/events?view=discussions&item_id=${encodeURIComponent(eventId)}${messageId ? `&message_id=${encodeURIComponent(messageId)}` : ""}` : null;
    }
    if (reviewModerationTypes.has(eventName) || reviewSubmissionTypes.has(eventName)) {
      const module = reviewModuleForRoute(notification, eventName) ?? "training";
      const data = notificationData(notification);
      const params = new URLSearchParams({ view: "reviews" });
      const itemId = reviewItemIdForModule(notification, module);
      const reviewId = readNonEmptyString(data.review_id);
      const status = readNonEmptyString(data.status) ?? readNonEmptyString(data.new_status);
      if (itemId) params.set("item_id", itemId);
      if (reviewId) params.set("review_id", reviewId);
      if (status) params.set("status", status);
      if (eventName.includes("deleted") || status === "deleted") params.set("show_audit", "true");
      return `/${module === "training" ? "trainings" : `${module}s`}?${params.toString()}`;
    }
    if (platformTrainingTypes.has(eventName)) return "/approval-queue?type=trainings";
    if (platformEbookTypes.has(eventName)) return "/approval-queue?type=ebooks";
    if (blogWorkflowTypes.has(eventName)) {
      const blogId = blogIdForRoute(notification);
      return blogId ? `/blog-approval-queue?post_id=${encodeURIComponent(blogId)}` : "/blog-approval-queue";
    }
    if (blogModerationTypes.has(eventName)) return "/blog-engagement?tab=moderation";
    const platformText = `${notification.title ?? ""} ${notification.body ?? ""} ${eventName}`.toLocaleLowerCase();
    if (/\bebook\b/.test(platformText) && /\b(submitted|submission|approval requested|waiting for approval|sent for approval|needs approval|pending approval)\b/.test(platformText)) return "/approval-queue?type=ebooks";
    if (/\b(blog|news|article|post)\b/.test(platformText) && /\b(submitted|submission|approval requested|waiting for approval|needs approval|pending approval)\b/.test(platformText)) return "/blog-approval-queue";
    return null;
  }
  if (blogWorkflowTypes.has(eventName)) {
    const blogId = blogIdForRoute(notification);
    // Approval, rejection, and change requests all open Post Details with the decision banner and feedback.
    if (blogId && !enterpriseBlogListTypes.has(eventName)) return enterpriseBlogPostRoute(blogId);
    return "/admin/my-blogs";
  }
  if (eventFeedbackTypes.has(eventName)) {
    const eventId = eventIdForRoute(notification);
    return eventId ? `/admin/events/${encodeURIComponent(eventId)}?tab=reviews&subview=feedback` : null;
  }
  if (eventDiscussionTypes.has(eventName) || eventName.startsWith("event_discussion") || (eventName.includes("discussion") && Boolean(eventIdForRoute(notification)))) {
    const eventId = eventIdForRoute(notification);
    if (!eventId) return null;
    const data = notificationData(notification);
    const deepLink = readNonEmptyString(data.deep_link) ?? readNonEmptyString(data.target_url);
    if (deepLink && deepLink.startsWith("/")) return deepLink;

    const messageId = readNonEmptyString(data.message_id) ?? readNonEmptyString(data.messageId) ?? readNonEmptyString(data.discussion_id) ?? readNonEmptyString(data.item_id);
    const replyId = readNonEmptyString(data.reply_id) ?? readNonEmptyString(data.replyId);
    const isFlaggedOrReview = eventName.includes("flagged") || eventName.includes("pending") || eventName.includes("moderation");
    const params = new URLSearchParams({ tab: "discussion" });
    if (isFlaggedOrReview) params.set("subview", "flagged");
    if (messageId) params.set("message_id", messageId);
    if (replyId) params.set("reply_id", replyId);
    return `/admin/events/${encodeURIComponent(eventId)}?${params.toString()}`;
  }
  if (trainingDiscussionTypes.has(eventName)) {
    const trainingId = trainingIdForRoute(notification);
    if (!trainingId) return null;
    const params = new URLSearchParams({ tab: "live" });
    const discussionId = readNonEmptyString(notificationData(notification).discussion_id);
    if (discussionId) params.set("discussion_id", discussionId);
    return `/admin/trainings/${encodeURIComponent(trainingId)}?${params.toString()}`;
  }
  if (reviewModerationTypes.has(eventName) || reviewSubmissionTypes.has(eventName)) {
    const data = notificationData(notification);
    const module = reviewModuleForRoute(notification, eventName) ?? "training";
    const itemId = reviewItemIdForModule(notification, module);
    const reviewId = readNonEmptyString(data.review_id) ?? readNonEmptyString(data.reviewId) ?? readNonEmptyString(data.id);
    const status = (
      readNonEmptyString(data.new_status)
      ?? readNonEmptyString(data.to_status)
      ?? readNonEmptyString(data.action)
      ?? readNonEmptyString(data.status)
    )?.toLocaleLowerCase();
    const combinedText = `${notification.title ?? ""} ${notification.body ?? ""} ${eventName} ${status ?? ""}`.toLocaleLowerCase();
    const isDeleted = eventName.includes("delete") || status === "deleted" || combinedText.includes("deleted") || combinedText.includes("delet");
    const params = new URLSearchParams({ tab: "reviews" });
    if (reviewId) params.set("review_id", reviewId);
    if (isDeleted) {
      params.set("status", "deleted");
      params.set("show_audit", "true");
    }
      if (itemId) {
        if (module === "product" || module === "service") {
          return `/admin/${module}s/${encodeURIComponent(itemId)}?${params.toString()}`;
        }
        return `/admin/${module === "training" ? "trainings" : `${module}s`}/${encodeURIComponent(itemId)}?${params.toString()}`;
      }
      if (module === "product" || module === "service") return `/admin/${module}s?${params.toString()}`;
    return `/admin/${module === "training" ? "trainings" : `${module}s`}?${params.toString()}`;
  }
  const trainingId = trainingIdForRoute(notification);
  if (trainingId) {
    const tab = reviewSubmissionTypes.has(eventName) ? "reviews" : null;
    const data = notificationData(notification);
    const hasEnrollmentId = Boolean(readNonEmptyString(data.enrollment_id) ?? readNonEmptyString(data.enrolment_id));
    const enrollmentTab = trainingEnrollmentTypes.has(eventName)
      || hasEnrollmentId
      || /enrol|enroll|registration|registered|booking|application/.test(eventName);
    const params = tab ? new URLSearchParams({ tab }) : enrollmentTab ? new URLSearchParams({ tab: "enrolments" }) : null;
    const reviewId = readNonEmptyString(notificationData(notification).review_id);
    if (params && reviewId) params.set("review_id", reviewId);
    return `/admin/trainings/${encodeURIComponent(trainingId)}${params ? `?${params.toString()}` : ""}`;
  }
  if (reviewSubmissionTypes.has(eventName)) {
    const eventId = eventIdForRoute(notification);
    if (!eventId) return null;
    const params = new URLSearchParams({ tab: "reviews" });
    const reviewId = readNonEmptyString(notificationData(notification).review_id);
    if (reviewId) params.set("review_id", reviewId);
    return `/admin/events/${encodeURIComponent(eventId)}?${params.toString()}`;
  }
  if (eventRegistrationTypes.has(eventName) || /registration|registered|enrol|enroll|booking|ticket/.test(eventName)) {
    const eventId = eventIdForRoute(notification);
    if (!eventId) return null;
    return `/admin/events/${encodeURIComponent(eventId)}?tab=registrations`;
  }
  const enterpriseText = `${notification.title ?? ""} ${notification.body ?? ""} ${eventName}`.toLocaleLowerCase();
  // Legacy decision events without a typed `training_*` name still need to reach the Training
  // details page where the Enterprise Admin reads the reviewer feedback banner.
  if (/\b(training|course)\b/.test(enterpriseText) && /\b(approved|rejected|changes requested|revision)\b/.test(enterpriseText)) {
    const trainingId = trainingIdForRoute(notification);
    return trainingId ? `/admin/trainings/${encodeURIComponent(trainingId)}` : "/admin/trainings";
  }
  if (/\bblog\b/.test(enterpriseText) && /\b(approved|rejected|changes requested|revision)\b/.test(enterpriseText)) {
    const blogId = blogIdForRoute(notification) ?? readNonEmptyString(notificationData(notification).id);
    return blogId ? `/admin/my-blogs?edit=${encodeURIComponent(blogId)}` : "/admin/my-blogs";
  }
  if (!enterpriseEventTypes.has(eventName)) return null;
  const eventId = eventIdForRoute(notification);
  if (!eventId) return null;
  return eventName === "event_changes_requested" ? `/admin/events/${encodeURIComponent(eventId)}/edit` : `/admin/events/${encodeURIComponent(eventId)}`;
}

/** Marks a notification read without allowing a read failure to block app-router navigation. */
export function handleNotificationClick(
  notification: NotificationRouteInput & { id: string },
  scope: "enterprise" | "platform",
  markRead: (id: string) => Promise<void> | void,
  navigate: (target: string) => void,
  targetOverride?: string | null,
): string | null {
  try {
    void Promise.resolve(markRead(notification.id)).catch(() => undefined);
  } catch {
    // Navigation remains available when a synchronous read adapter fails.
  }
  const target = targetOverride ?? resolveNotificationTarget(notification, scope);
  if (target) navigate(target);
  return target;
}

/** Resolves an Event notification target for existing Event-only consumers. */
export function resolveEventNotificationTarget(
  notification: NotificationRouteInput,
  scope: "enterprise" | "platform",
): string | null {
  if (!resolveNotificationEventName(notification).startsWith("event_")) return null;
  return resolveNotificationTarget(notification, scope);
}

/** Extracts reviewer feedback from a workflow notification without echoing it when the body already contains it. */
export function notificationReason(notification: Pick<RealtimeNotification, "data" | "body"> & { metadata?: Record<string, unknown> }): string | null {
  const reason =
    readNonEmptyString(notification.data.reason) ??
    readNonEmptyString(notification.metadata?.reason) ??
    readNonEmptyString(notification.data.review_reason) ??
    readNonEmptyString(notification.metadata?.review_reason) ??
    readNonEmptyString(notification.data.review_note) ??
    readNonEmptyString(notification.metadata?.review_note) ??
    readNonEmptyString(notification.data.suspension_reason) ??
    readNonEmptyString(notification.metadata?.suspension_reason) ??
    readNonEmptyString(notification.data.rejection_reason) ??
    readNonEmptyString(notification.metadata?.rejection_reason) ??
    readNonEmptyString(notification.data.deletion_reason) ??
    readNonEmptyString(notification.metadata?.deletion_reason) ??
    readNonEmptyString(notification.data.moderation_reason) ??
    readNonEmptyString(notification.metadata?.moderation_reason) ??
    readNonEmptyString(notification.data.last_admin_notes) ??
    readNonEmptyString(notification.metadata?.last_admin_notes) ??
    readNonEmptyString(notification.data.admin_notes) ??
    readNonEmptyString(notification.metadata?.admin_notes) ??
    readNonEmptyString(notification.data.admin_note) ??
    readNonEmptyString(notification.metadata?.admin_note) ??
    readNonEmptyString(notification.data.note) ??
    readNonEmptyString(notification.metadata?.note);
  return reason && !notification.body.toLocaleLowerCase().includes(reason.toLocaleLowerCase()) ? reason : null;
}

/** Formats Blog & News workflow notifications for the shared web notification tray. */
export function formatBlogWorkflowNotification(
  notification: NotificationRouteInput,
): { title: string; message: string } | null {
  const eventName = resolveNotificationEventName(notification);
  if (!blogWorkflowTypes.has(eventName)) return null;
  const data = notificationData(notification);
  const postTitle = [
    data.blog_title,
    data.blogTitle,
    data.post_title,
    data.postTitle,
    data.item_title,
    data.item_name,
  ].map(readNonEmptyString).find((value): value is string => value !== null);
  const rawPostType = [data.kind, data.post_type, data.postType, data.content_type, data.contentType]
    .map(readNonEmptyString)
    .find((value): value is string => value !== null)
    ?.toLocaleLowerCase();
  const postType = rawPostType === "blog" ? "Blog" : rawPostType === "news" ? "News" : rawPostType === "both" ? "Blog & News" : null;
  const subject = postTitle ? `"${postTitle}"` : `This ${postType ?? "Blog & News"} post`;
  const excerpt = readNonEmptyString(data.excerpt) ?? readNonEmptyString(data.summary) ?? readNonEmptyString(data.description) ?? readNonEmptyString(data.content_preview);
  const detail = excerpt ? ` — ${excerpt.slice(0, 120)}${excerpt.length > 120 ? "…" : ""}` : "";
  const submitted = { title: "New Blog & News submission", message: `${subject} was submitted for review.${detail}` };
  const changesRequested = { title: "Changes requested", message: `Updates are requested for ${subject}.${detail}` };
  const copy: Record<string, { title: string; message: string }> = {
    blog_submitted: submitted,
    blog_submitted_for_approval: submitted,
    blog_submission: submitted,
    blog_approval_requested: submitted,
    blog_post_submitted: submitted,
    blog_post_submitted_for_approval: submitted,
    blog_post_approval_requested: submitted,
    blog_approved: { title: "Blog & News approved", message: `${subject} has been approved.${detail}` },
    blog_post_approved: { title: "Blog & News approved", message: `${subject} has been approved.${detail}` },
    blog_published: { title: `${postType ?? "Blog & News"} published`, message: `${subject} is now published.${detail}` },
    blog_post_published: { title: `${postType ?? "Blog & News"} published`, message: `${subject} is now published.${detail}` },
    blog_changes_requested: changesRequested,
    blog_post_changes_requested: changesRequested,
    blog_revision_requested: changesRequested,
    blog_needs_revision: changesRequested,
    blog_rejected: { title: "Blog & News rejected", message: `${subject} was rejected.${detail}` },
    blog_post_rejected: { title: "Blog & News rejected", message: `${subject} was rejected.${detail}` },
    blog_unpublished: { title: "Blog & News unpublished", message: `${subject} was unpublished.${detail}` },
    blog_post_unpublished: { title: "Blog & News unpublished", message: `${subject} was unpublished.${detail}` },
    blog_deleted: { title: "Blog & News deleted", message: `${subject} was deleted.${detail}` },
    blog_post_deleted: { title: "Blog & News deleted", message: `${subject} was deleted.${detail}` },
  };
  const formatted = copy[eventName] ?? { title: notification.title ?? "Blog & News update", message: notification.body ?? "A Blog & News post was updated." };
  // Preserve a backend-authored detailed message when the notification API did not
  // provide a separate excerpt in metadata.
  if (!excerpt && notification.body?.trim()) {
    return { ...formatted, message: notification.body.trim() };
  }
  return formatted;
}

/** Reads attendee and Event labels from Mobile Event feedback notification metadata. */
export function formatEventFeedbackNotificationDetails(
  notification: NotificationRouteInput,
): { attendeeName: string | null; eventTitle: string | null; comment: string | null } | null {
  if (!eventFeedbackTypes.has(resolveNotificationEventName(notification))) {
    return null;
  }
  const data = notificationData(notification);
  const attendee = recordValue(data.attendee ?? data.participant ?? data.learner ?? data.author);
  const event = recordValue(data.event);
  const attendeeName = [data.attendee_name, data.participant_name, data.learner_name, data.reviewer_name, attendee.full_name, attendee.name, attendee.display_name]
    .map(readNonEmptyString)
    .find((value): value is string => value !== null && !value.includes("@")) ?? null;
  const eventTitle = [data.event_title, data.event_name, data.item_name, data.item_title, event.title, event.name]
    .map(readNonEmptyString)
    .find((value): value is string => value !== null) ?? null;
  const comment = readNonEmptyString(data.comment);
  return { attendeeName, eventTitle, comment };
}

/** Extracts Training titles and discussion sender names from notification API metadata. */
export function formatTrainingNotificationDetails(
  notification: Pick<RealtimeNotification, "notification_type" | "title" | "body" | "data">,
): { trainingTitle: string | null; senderName: string | null; learnerName: string | null; enrollmentStatus: string | null } {
  const data = notificationData({ notification_type: notification.notification_type, data: notification.data, title: notification.title, body: notification.body });
  const training = recordValue(data.training);
  const trainingTitle =
    readNonEmptyString(data.training_title) ??
    readNonEmptyString(data.trainingTitle) ??
    readNonEmptyString(data.training_name) ??
    readNonEmptyString(data.trainingName) ??
    readNonEmptyString(data.course_title) ??
    readNonEmptyString(data.entity_title) ??
    readNonEmptyString(training.title) ??
    readNonEmptyString(training.name);

  const type = [
    notification.notification_type,
    readNonEmptyString(data.type),
    readNonEmptyString(data.event_type),
    readNonEmptyString(data.action),
    readNonEmptyString(data.category),
  ].filter(Boolean).join(" ").toLocaleLowerCase();
  const isTrainingDiscussion = (type.includes("discussion") || type.includes("question_posted"))
    && (type.includes("training") || Boolean(trainingIdForRoute({ notification_type: notification.notification_type, data })));
  const hasEnrollmentId = Boolean(readNonEmptyString(data.enrollment_id) ?? readNonEmptyString(data.enrolment_id));
  const isTrainingEnrollment = trainingEnrollmentTypes.has(resolveNotificationEventName({ notification_type: notification.notification_type, data, title: notification.title, body: notification.body }))
    || (hasEnrollmentId && Boolean(trainingIdForRoute({ notification_type: notification.notification_type, data })));
  const discussion = recordValue(data.discussion);
  const sender = recordValue(
    data.sender ?? data.author ?? data.actor ?? data.user ?? data.created_by
      ?? discussion.sender ?? discussion.author ?? discussion.actor ?? discussion.user,
  );
  const senderName = isTrainingDiscussion
    ? [
        readNonEmptyString(data.sender_name),
        readNonEmptyString(data.senderName),
        readNonEmptyString(data.author_name),
        readNonEmptyString(data.authorName),
        readNonEmptyString(data.actor_name),
        readNonEmptyString(data.actorName),
        readNonEmptyString(data.user_name),
        readNonEmptyString(data.userName),
        readNonEmptyString(data.participant_name),
        readNonEmptyString(data.learner_name),
        readNonEmptyString(data.created_by_name),
        readNonEmptyString(data.createdByName),
        readNonEmptyString(sender.display_name),
        readNonEmptyString(sender.full_name),
        readNonEmptyString(sender.name),
      ].find((name): name is string => typeof name === "string" && !name.includes("@")) ?? null
    : null;

  const learnerName = isTrainingEnrollment
    ? [data.learner_name, data.applicant_name, data.participant_name, data.student_name, data.user_name, data.sender_name]
        .map(readNonEmptyString)
        .find((name): name is string => Boolean(name && !name.includes("@"))) ?? null
    : null;
  const enrollmentStatus = isTrainingEnrollment
    ? readNonEmptyString(data.enrollment_status) ?? readNonEmptyString(data.enrolment_status) ?? readNonEmptyString(data.status)
    : null;

  return { trainingTitle, senderName, learnerName, enrollmentStatus };
}

/** Extracts safe learner and item details from a new review notification. */
export function formatReviewNotificationDetails(
  notification: Pick<RealtimeNotification, "notification_type" | "data"> & {
    category?: string;
    metadata?: Record<string, unknown>;
  },
): { learnerName: string | null; itemName: string | null; itemType: "Training" | "Event" | "Product" | "Service" | null; rating: number | null; reviewComment: string | null } {
  const data = notificationData(notification);
  const notificationType = resolveNotificationEventName(notification);
  if (!reviewSubmissionTypes.has(notificationType)) {
    return { learnerName: null, itemName: null, itemType: null, rating: null, reviewComment: null };
  }

  const learnerName = [data.learner_name, data.reviewer_name, data.participant_name, data.author_name]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0 && !value.includes("@"))
    ?.trim() ?? null;
  const module = reviewModuleForRoute(notification, notificationType);
  const itemName = [
    data.item_name,
    data.training_name,
    data.event_name,
    data.product_name,
    data.service_name,
    data.training_title,
    data.event_title,
    data.item_title,
    data.entity_title,
  ].find((value): value is string => typeof value === "string" && value.trim().length > 0)?.trim() ?? null;
  const rawRating = data.rating;
  const rating = typeof rawRating === "number" && Number.isInteger(rawRating) && rawRating >= 1 && rawRating <= 5
    ? rawRating
    : typeof rawRating === "string" && /^[1-5]$/.test(rawRating)
      ? Number(rawRating)
      : null;
  const nestedReview = recordValue(data.review);
  const reviewComment = [
    data.review_comment,
    data.review_text,
    data.review_message,
    data.review_content,
    data.comment,
    nestedReview.comment,
    nestedReview.review_text,
    nestedReview.content,
    nestedReview.text,
  ].map(readNonEmptyString).find((value): value is string => value !== null) ?? null;

  return {
    learnerName,
    itemName,
    itemType: module === "training" ? "Training" : module === "event" ? "Event" : module === "product" ? "Product" : module === "service" ? "Service" : null,
    rating,
    reviewComment,
  };
}

/** Uses the review status metadata to avoid stale submission copy in older notifications. */
export function formatReviewSubmissionNotification(
  notification: Pick<RealtimeNotification, "notification_type" | "data"> & {
    category?: string;
    metadata?: Record<string, unknown>;
    title?: string;
    body?: string;
  },
): { title: string; message: string } | null {
  const eventName = resolveNotificationEventName(notification);
  if (!reviewSubmissionTypes.has(eventName)) return null;

  const data = notificationData(notification);
  const status = (readNonEmptyString(data.status) ?? readNonEmptyString(data.moderation_status))?.toLocaleLowerCase();
  if (status !== "approved" && status !== "pending") return null;

  const details = formatReviewNotificationDetails(notification);
  const module = reviewModuleForRoute(notification, eventName);
  const itemType = details.itemType ?? (module === "training" ? "Training" : module === "event" ? "Event" : module === "product" ? "Product" : module === "service" ? "Service" : null);
  if (!itemType) return null;

  const learnerName = details.learnerName ?? (module === "product" || module === "service" ? "A customer" : null);
  const itemName = details.itemName;
  const rating = details.rating === null ? "" : `${details.rating}-star `;
  const reviewComment = details.reviewComment ? ` Review: "${details.reviewComment.replace(/\s+/g, " ")}"` : "";
  if (status === "approved") {
    return {
      title: `${itemType} review published`,
      message: `${learnerName ?? "A learner"} posted a ${rating}review${itemName ? ` on \"${itemName}\"` : ""}.${reviewComment}`,
    };
  }

  const verb = data.resubmitted === true ? "resubmitted" : "submitted";
  return {
    title: `${itemType} review ${verb}`,
    message: `${learnerName ?? "A learner"} ${verb} a review${itemName ? ` of \"${itemName}\"` : ""}.${reviewComment}`,
  };
}

/** Extracts Event title, sender name, content preview, and announcement flag from discussion notification. */
export function formatEventDiscussionNotificationDetails(
  notification: Pick<RealtimeNotification, "notification_type" | "data"> & {
    category?: string;
    metadata?: Record<string, unknown>;
    title?: string;
    body?: string;
  },
): {
  eventName: string | null;
  senderName: string | null;
  messageContent: string | null;
  isAnnouncement: boolean;
  isFlagged: boolean;
  isPendingReview: boolean;
} {
  const data = notificationData(notification);
  const event = recordValue(data.event);
  const discussion = recordValue(data.discussion);
  const eventName = [
    data.event_name,
    data.eventName,
    data.event_title,
    data.eventTitle,
    data.title,
    event.name,
    event.title,
  ].map(readNonEmptyString).find((v): v is string => v !== null) ?? null;

  const senderName = [
    data.sender_name,
    data.senderName,
    data.author_name,
    data.authorName,
    data.participant_name,
    discussion.sender_name,
    discussion.author_name,
  ].map(readNonEmptyString).find((v): v is string => v !== null && !v.includes("@")) ?? null;

  const messageContent = [
    data.message,
    data.content,
    data.comment,
    discussion.content,
    discussion.message,
  ].map(readNonEmptyString).find((v): v is string => v !== null) ?? null;

  const eventType = resolveNotificationEventName(notification);
  const isAnnouncement = eventType.includes("announcement") || data.is_announcement === true;
  const isFlagged = eventType.includes("flagged") || eventType.includes("pending");
  const isPendingReview = eventType.includes("pending") || eventType.includes("moderation") || eventType.includes("flagged_for_review");

  return {
    eventName,
    senderName,
    messageContent,
    isAnnouncement,
    isFlagged,
    isPendingReview,
  };
}
