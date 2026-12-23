import { strict as assert } from "node:assert";
import { test } from "vitest";

import {
  formatBlogWorkflowNotification,
  formatEventDiscussionNotificationDetails,
  formatEventFeedbackNotificationDetails,
  formatTrainingNotificationDetails,
  handleNotificationClick,
  notificationReason,
  resolveNotificationTarget,
} from "./event-notification-routing.ts";
import { formatEventDiscussionNotificationDetails as formatPublicEventDiscussionNotificationDetails } from "./index.ts";

const resubmittedEventId = "6784cc71-f2c7-4712-a732-29bcffdb849f";

test("public realtime package exports event discussion notification details", () => {
  assert.equal(formatPublicEventDiscussionNotificationDetails, formatEventDiscussionNotificationDetails);
});

test("provider application notifications open the applicant and service workflows", () => {
  for (const category of [
    "provider_application_submitted",
    "provider_application_changes_requested",
    "provider_application_rejected",
    "provider_application_suspended",
    "provider_application_reinstated",
    "provider_credential_expiring",
    "provider_portal_access_ready",
    "provider_portal_access_failed",
  ]) {
    assert.equal(
      resolveNotificationTarget(
        {
          notification_type: "automatic",
          category,
          metadata: { entity_type: "provider_application", application_id: "app-1" },
          data: {},
        },
        "enterprise",
      ),
      "/onboarding/individual",
    );
  }
  assert.equal(
    resolveNotificationTarget(
      {
        notification_type: "automatic",
        category: "provider_application_approved",
        metadata: { entity_type: "provider_application", application_id: "app-1" },
        data: {},
      },
      "provider",
    ),
    "/onboarding/individual",
  );
  assert.equal(
    resolveNotificationTarget(
      {
        notification_type: "automatic",
        category: "provider_application_approved",
        metadata: {
          entity_type: "provider_application",
          portal_access: "active",
        },
        data: {},
      },
      "provider",
    ),
    "/admin/services/create",
  );
});

test("provider portal notifications open the provider or Platform review workflow", () => {
  assert.equal(
    resolveNotificationTarget(
      {
        notification_type: "automatic",
        category: "provider_portal_access_ready",
        metadata: { entity_type: "provider_application", application_id: "app-1" },
        data: {},
      },
      "provider",
    ),
    "/onboarding/individual",
  );
  assert.equal(
    resolveNotificationTarget(
      {
        notification_type: "automatic",
        category: "provider_portal_access_failed",
        metadata: { entity_type: "provider_application", application_id: "app-1" },
        data: {},
      },
      "platform",
    ),
    "/physician-applications/app-1",
  );
});

test("queued provider applications open the Platform Admin review detail", () => {
  assert.equal(
    resolveNotificationTarget(
      {
        notification_type: "automatic",
        category: "provider_application_queued",
        metadata: {
          entity_type: "provider_application",
          application_id: "app-1",
        },
        data: {},
      },
      "platform",
    ),
    "/physician-applications/app-1",
  );
  assert.equal(
    resolveNotificationTarget(
      {
        notification_type: "automatic",
        category: "provider_application_queued",
        metadata: { entity_type: "other", application_id: "app-1" },
        data: {},
      },
      "platform",
    ),
    null,
  );
});

test("provider expiry reminders open the Platform Admin review queue or application", () => {
  assert.equal(
    resolveNotificationTarget(
      {
        notification_type: "automatic",
        category: "provider_credential_expiring",
        metadata: {
          entity_type: "provider_application",
          application_id: "app-1",
        },
        data: {},
      },
      "platform",
    ),
    "/physician-applications/app-1",
  );
  assert.equal(
    resolveNotificationTarget(
      {
        notification_type: "automatic",
        category: "provider_credential_expiring",
        metadata: { entity_type: "provider_application" },
        data: {},
      },
      "platform",
    ),
    "/physician-applications",
  );
});

test("admin-specific provider expiry reminders open the Platform Admin application", () => {
  assert.equal(
    resolveNotificationTarget(
      {
        notification_type: "automatic",
        category: "provider_credential_expiring_admin",
        metadata: {
          entity_type: "provider_application",
          application_id: "app-1",
        },
        data: {},
      },
      "platform",
    ),
    "/physician-applications/app-1",
  );
});
test("Event notification targets use the Event metadata ID", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "event_submitted", data: { event_id: "event-1" } }, "platform"),
    "/approval-queue?type=events",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "event_approved", data: { event_id: "event-1" } }, "enterprise"),
    "/admin/events/event-1",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "event_rejected", data: { entity_type: "event", entity_id: "event-2" } }, "enterprise"),
    "/admin/events/event-2",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "event_changes_requested", data: { event_id: resubmittedEventId } }, "enterprise"),
    `/admin/events/${resubmittedEventId}/edit`,
  );
});

test("Blog moderation notifications open the AI moderation tab", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_comment_review_requested", data: {} }, "platform"),
    "/blog-engagement?tab=moderation",
  );
});

test("Training submission notifications open the Training approval queue tab", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "training_submitted",
      data: {},
      title: "Training submitted for approval",
      body: "selfplace was submitted for approval.",
    }, "platform"),
    "/approval-queue?type=trainings",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "workflow",
      category: "workflow",
      data: {},
      title: "Training submitted for approval",
      body: "selfplace was submitted for approval.",
    }, "platform"),
    "/approval-queue?type=trainings",
  );
});

test("eBook submission notifications open the eBooks approval queue tab", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      category: "ebook_submitted",
      title: "eBook waiting for approval",
      body: "The eBook Clinical Care Essentials was sent for approval.",
      data: {},
    }, "platform"),
    "/approval-queue?type=ebooks",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "ebook_submitted",
      data: {},
    }, "platform"),
    "/approval-queue?type=ebooks",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "workflow",
      title: "eBook waiting for approval",
      body: "The eBook was sent for approval.",
      data: {},
    }, "platform"),
    "/approval-queue?type=ebooks",
  );
});

test("eBook decision notifications open the Enterprise Training", () => {
  for (const notification_type of ["ebook_approved", "ebook_changes_requested"]) {
    assert.equal(
      resolveNotificationTarget({
        notification_type,
        metadata: { training_id: "t-123" },
        data: {},
      }, "enterprise"),
      "/admin/trainings/t-123",
    );
  }
});

test("Enterprise Training notifications open the specific admin Training", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "training_enrollment_accepted",
      data: { training_id: "training-1" },
    }, "enterprise"),
    "/admin/trainings/training-1?tab=enrolments",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      category: "training_enrollment_created",
      metadata: { entity_type: "training", training_id: "training-3", enrollment_id: "enrollment-3", status: "pending_approval" },
      data: {},
    }, "enterprise"),
    "/admin/trainings/training-3?tab=enrolments",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "workflow",
      data: { training: { id: "training-2" } },
      title: "Training published",
    }, "enterprise"),
    "/admin/trainings/training-2",
  );
});

test("Training decision notifications open the specific admin Training for revision feedback", () => {
  for (const notification_type of ["training_approved", "training_rejected", "training_changes_requested", "training_needs_revision", "training_revision_requested"]) {
    assert.equal(
      resolveNotificationTarget({ notification_type, data: { training_id: "training-42" } }, "enterprise"),
      "/admin/trainings/training-42",
    );
  }
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      category: "training_changes_requested",
      metadata: { entity_type: "training", training_id: "training-43" },
      data: {},
    }, "enterprise"),
    "/admin/trainings/training-43",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      category: "workflow",
      title: "Training approved",
      body: "The course was approved.",
      data: {},
    }, "enterprise"),
    "/admin/trainings",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      category: "workflow",
      title: "eBook approved",
      body: "The eBook was approved.",
      data: {},
    }, "enterprise"),
    null,
  );
});

test("notification reasons read reviewer notes from last_admin_notes and admin_notes", () => {
  assert.equal(
    notificationReason({ data: { last_admin_notes: "Add captions to lesson two." }, body: "Training changes requested" }),
    "Add captions to lesson two.",
  );
  assert.equal(
    notificationReason({ data: {}, metadata: { admin_notes: "Fix the promotional video." }, body: "Training changes requested" }),
    "Fix the promotional video.",
  );
  assert.equal(
    notificationReason({ data: { last_admin_notes: "Add captions" }, body: "Add captions were requested" }),
    null,
  );
});

test("notification reasons include provider review and suspension metadata safely", () => {
  assert.equal(
    notificationReason({
      data: { review_reason: "PAN card image is blurry." },
      metadata: {},
      body: "Application changes requested",
    }),
    "PAN card image is blurry.",
  );
  assert.equal(
    notificationReason({
      data: {},
      metadata: { suspension_reason: "Credential expired." },
      body: "Provider suspended",
    }),
    "Credential expired.",
  );
});

test("Event notification click marks the item and navigates when read fails", async () => {
  const calls: string[] = [];
  const target = handleNotificationClick(
    { id: "notification-1", notification_type: "event_changes_requested", data: { event_id: resubmittedEventId } },
    "enterprise",
    () => { calls.push("read"); return Promise.reject(new Error("read unavailable")); },
    (path) => calls.push(`navigate:${path}`),
  );
  await Promise.resolve();
  assert.equal(target, `/admin/events/${resubmittedEventId}/edit`);
  assert.deepEqual(calls, ["read", `navigate:/admin/events/${resubmittedEventId}/edit`]);
});

test("Event routing also accepts a nested Event metadata object", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "event_approved", data: { event: { id: resubmittedEventId } } }, "enterprise"),
    `/admin/events/${resubmittedEventId}`,
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "event_approved", data: {} }, "enterprise"),
    null,
  );
});

test("Event routing prefers the workflow notification type over a generic category", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "event_changes_requested",
      category: "workflow",
      metadata: { event_id: resubmittedEventId },
      data: {},
    }, "enterprise"),
    `/admin/events/${resubmittedEventId}/edit`,
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "event_submitted",
      category: "workflow",
      metadata: { event_id: resubmittedEventId },
      data: {},
    }, "platform"),
    "/approval-queue?type=events",
  );
});

test("generic Event submission notifications still open the Event approval tab", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      category: "workflow",
      metadata: { entity_type: "event", event_id: "event-approval-1" },
      data: {},
      title: "Event submitted for approval",
    }, "platform"),
    "/approval-queue?type=events",
  );
});

test("Event click routing reads metadata and navigates when the read request fails", async () => {
  const calls: string[] = [];
  handleNotificationClick(
    {
      id: "notification-2",
      notification_type: "event_changes_requested",
      category: "workflow",
      metadata: { event_id: resubmittedEventId },
      data: {},
    },
    "enterprise",
    () => Promise.reject(new Error("read unavailable")),
    (path) => calls.push(path),
  );
  await Promise.resolve();
  assert.deepEqual(calls, [`/admin/events/${resubmittedEventId}/edit`]);
});

test("Group invitation navigation still proceeds when marking the notification read fails", async () => {
  const calls: string[] = [];
  const target = "/admin/messages?tab=groups&mode=invitations&invitationTab=sent&sentStatus=declined";
  handleNotificationClick(
    { id: "group-invitation-declined", notification_type: "automatic", category: "group_invitation_declined", metadata: { action: "declined", entity_type: "group" }, data: {} },
    "enterprise",
    () => Promise.reject(new Error("read unavailable")),
    (path) => calls.push(path),
    target,
  );
  await Promise.resolve();
  assert.deepEqual(calls, [target]);
});

test("Group lifecycle navigation preserves mark-as-read behavior", async () => {
  const calls: string[] = [];
  const target = "/admin/messages?tab=groups&groupId=11111111-1111-4111-8111-111111111111";
  handleNotificationClick(
    { id: "group-closed-notification", category: "group_closed", data: { conversation_id: "11111111-1111-4111-8111-111111111111" } },
    "enterprise",
    (id) => { calls.push(`read:${id}`); return Promise.resolve(); },
    (path) => calls.push(`navigate:${path}`),
    target,
  );
  await Promise.resolve();
  assert.deepEqual(calls, ["read:group-closed-notification", `navigate:${target}`]);
});

test("Group report status navigation preserves mark-as-read behavior", async () => {
  const calls: string[] = [];
  const target = "/admin/messages?tab=groups&mode=submitted-reports&submittedReportStatus=resolved&submittedReportId=11111111-1111-4111-8111-111111111111";
  handleNotificationClick(
    {
      id: "group-report-status-notification",
      category: "group_report_status",
      metadata: {
        report_id: "11111111-1111-4111-8111-111111111111",
        status: "resolved",
      },
    },
    "enterprise",
    (id) => { calls.push(`read:${id}`); return Promise.resolve(); },
    (path) => calls.push(`navigate:${path}`),
    target,
  );
  await Promise.resolve();
  assert.deepEqual(calls, ["read:group-report-status-notification", `navigate:${target}`]);
});

test("training discussion and review notifications open the matching Enterprise tab", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "training_question_posted", metadata: { training_id: "training-1", discussion_id: "discussion-1" }, data: {} }, "enterprise"),
    "/admin/trainings/training-1?tab=live&discussion_id=discussion-1",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "review_submitted", metadata: { entity_type: "training", training_id: "training-2", review_id: "review-1" }, data: {} }, "enterprise"),
    "/admin/trainings/training-2?tab=reviews&review_id=review-1",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "review_submitted", metadata: { entity_type: "event", event_id: "event-3", review_id: "review-2" }, data: {} }, "enterprise"),
    "/admin/events/event-3?tab=reviews&review_id=review-2",
  );
});

test("Event attendee feedback notifications show context and open the matching Event views", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "event_feedback", data: { event_id: "event-feedback-1" } }, "enterprise"),
    "/admin/events/event-feedback-1?tab=reviews&subview=feedback",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "event_feedback_submitted", metadata: { entity_type: "event", event_id: "event-feedback-2" }, data: {} }, "enterprise"),
    "/admin/events/event-feedback-2?tab=reviews&subview=feedback",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "event_feedback_submitted", data: { event_id: "event-feedback-2" } }, "platform"),
    "/events?view=reviews&item_id=event-feedback-2&subview=feedback",
  );
  assert.deepEqual(formatEventFeedbackNotificationDetails({
    notification_type: "automatic",
    category: "event_feedback_submitted",
    metadata: { event_id: "event-feedback-2", attendee_name: "Asha Rao", event_title: "Clinical Summit" },
    data: {},
  }), { attendeeName: "Asha Rao", eventTitle: "Clinical Summit", comment: null });
});

test("published Blog & News notifications open Enterprise Post Details", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "blog_published",
      metadata: { post_id: "platform-post-1", post_title: "Healthy habits" },
      data: {},
    }, "enterprise"),
    "/admin/my-blogs/platform-post-1",
  );
});

test("blog_post_* notifications route Super Admin to the Blog Approval Queue", () => {
  for (const notification_type of ["blog_post_submitted", "blog_post_approved", "blog_post_published", "blog_post_changes_requested", "blog_post_rejected"]) {
    assert.equal(
      resolveNotificationTarget({ notification_type, metadata: { post_id: "post-42" }, data: {} }, "platform"),
      "/blog-approval-queue?post_id=post-42",
    );
  }
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_submitted", data: {} }, "platform"),
    "/blog-approval-queue",
  );
});

test("blog_post_* decisions route Enterprise authors to Post Details", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_published", metadata: { post_id: "post-42" }, data: {} }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_approved", data: { blog_post_id: "post-42" } }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_changes_requested", metadata: { post_id: "post-42" }, data: {} }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_rejected", data: { post_id: "post-42" } }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_unpublished", data: { post_id: "post-42" } }, "enterprise"),
    "/admin/my-blogs",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_deleted", data: { post_id: "post-42" } }, "enterprise"),
    "/admin/my-blogs",
  );
});

test("legacy Enterprise edit deep links normalise to Post Details", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_changes_requested", data: { deep_link: "/admin/my-blogs?edit=post-42" } }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_rejected", data: { target_url: "/admin/my-blogs?edit=post%2042&tab=history" } }, "enterprise"),
    "/admin/my-blogs/post%2042",
  );
});

test("backend blog deep links take precedence for both scopes", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_changes_requested", data: { post_id: "post-42", deep_link: "/admin/my-blogs/post-42" } }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_submitted", data: { post_id: "post-42", target_url: "/blog-approval-queue?post_id=post-42&tab=history" } }, "platform"),
    "/blog-approval-queue?post_id=post-42&tab=history",
  );
});

test("legacy CMS blog deep links are normalised to real frontend routes", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_published", data: { deep_link: "/enterprise/cms/posts/post-42" } }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_submitted", data: { deep_link: "/enterprise/cms/posts/post-42?from=notification" } }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_changes_requested", data: { deep_link: "/enterprise/cms/posts/post-42" } }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_rejected", data: { target_url: "/enterprise/cms/posts/post-42" } }, "enterprise"),
    "/admin/my-blogs/post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_submitted", data: { deep_link: "/admin/cms/posts/post-42" } }, "platform"),
    "/blog-approval-queue?post_id=post-42",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "blog_post_approved", data: { deep_link: "/admin/cms/posts/post-42?tab=history" } }, "platform"),
    "/blog-approval-queue?post_id=post-42",
  );
});

test("blog_post_* notifications format with Blog & News workflow copy", () => {
  assert.deepEqual(
    formatBlogWorkflowNotification({ notification_type: "blog_post_changes_requested", data: { post_title: "Healthy habits" } }),
    { title: "Changes requested", message: "Updates are requested for \"Healthy habits\"." },
  );
  assert.deepEqual(
    formatBlogWorkflowNotification({ notification_type: "blog_post_published", data: { post_title: "Healthy habits", post_type: "news" } }),
    { title: "News published", message: "\"Healthy habits\" is now published." },
  );
});

test("review moderation and deletion notifications open the matching Super Admin queue", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "review_moderated", metadata: { entity_type: "training", training_id: "training-1", review_id: "review-1", new_status: "approved" }, data: {} }, "platform"),
    "/trainings?view=reviews&item_id=training-1&review_id=review-1&status=approved",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "review_deleted", metadata: { entity_type: "event", event_id: "event-1", review_id: "review-2", new_status: "deleted" }, data: {} }, "platform"),
    "/events?view=reviews&item_id=event-1&review_id=review-2&status=deleted&show_audit=true",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "review_deleted", metadata: { entity_type: "review", module: "training", review_id: "review-3", status: "deleted" }, data: {} }, "platform"),
    "/trainings?view=reviews&review_id=review-3&status=deleted&show_audit=true",
  );
});

test("Blog approval notifications open the Blog Approval Queue and preserve the post deep link", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "automatic",
      title: "New post is waiting for approval",
      body: "A Blog post is ready for review.",
      metadata: { entity_type: "blog", post_id: "blog-post-1" },
      data: {},
    }, "platform"),
    "/blog-approval-queue?post_id=blog-post-1",
  );
});

test("Enterprise review notifications open the exact review and deletion history", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "review_moderated", metadata: { entity_type: "training", training_id: "training-4", review_id: "review-4", new_status: "approved" }, data: {} }, "enterprise"),
    "/admin/trainings/training-4?tab=reviews&review_id=review-4",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "review_deleted", metadata: { entity_type: "event", event_id: "event-5", review_id: "review-5", action: "deleted" }, data: {} }, "enterprise"),
    "/admin/events/event-5?tab=reviews&review_id=review-5&status=deleted&show_audit=true",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "review_deleted", metadata: { entity_type: "review", module: "training", review_id: "review-6", action: "deleted" }, data: {} }, "enterprise"),
    "/admin/trainings?tab=reviews&review_id=review-6&status=deleted&show_audit=true",
  );
});

test("training question notifications expose the learner and training labels", () => {
  assert.deepEqual(formatTrainingNotificationDetails({
    notification_type: "automatic",
    title: "New question in a training discussion",
    body: "Lena asked in Python Advanced Bootcamp: How do I access lesson 3 resources?",
    data: { category: "training_question_posted", learner_name: "Lena", training_name: "Python Advanced Bootcamp", training_id: "training-1" },
  }), { trainingTitle: "Python Advanced Bootcamp", senderName: "Lena", learnerName: null, enrollmentStatus: null });
});

test("training application notifications expose learner, training, and pending status", () => {
  assert.deepEqual(formatTrainingNotificationDetails({
    notification_type: "automatic",
    title: "New training enrollment application",
    body: "A learner submitted an application.",
    data: {
      category: "training_enrollment_created",
      entity_type: "training",
      training_id: "training-4",
      training_name: "Clinical Telemedicine",
      enrollment_id: "enrollment-4",
      learner_name: "Taylor Learner",
      status: "pending_approval",
    },
  }), {
    trainingTitle: "Clinical Telemedicine",
    senderName: null,
    learnerName: "Taylor Learner",
    enrollmentStatus: "pending_approval",
  });
});

test("Event discussion reply and announcement notifications route to exact discussion thread in enterprise", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "event_discussion_reply_created",
      data: {
        event_id: "evt-101",
        message_id: "msg-001",
        reply_id: "reply-501",
      },
    }, "enterprise"),
    "/admin/events/evt-101?tab=discussion&message_id=msg-001&reply_id=reply-501",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "event_discussion_announcement",
      data: {
        event_id: "evt-101",
        message_id: "msg-001",
      },
    }, "enterprise"),
    "/admin/events/evt-101?tab=discussion&message_id=msg-001",
  );
});

test("Event discussion flagged review notifications open the flagged moderation subview", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "event_discussion_flagged",
      data: {
        event_id: "evt-101",
        message_id: "msg-002",
      },
    }, "enterprise"),
    "/admin/events/evt-101?tab=discussion&subview=flagged&message_id=msg-002",
  );
  assert.equal(
    resolveNotificationTarget({
      notification_type: "event_discussion_pending_nudge",
      data: {
        event_id: "evt-101",
      },
    }, "enterprise"),
    "/admin/events/evt-101?tab=discussion&subview=flagged",
  );
});

test("Super Admin platform notifications open event discussion oversight view", () => {
  assert.equal(
    resolveNotificationTarget({
      notification_type: "event_discussion_new",
      data: {
        event_id: "evt-101",
        message_id: "msg-001",
      },
    }, "platform"),
    "/events?view=discussions&item_id=evt-101&message_id=msg-001",
  );
});

test("formatEventDiscussionNotificationDetails extracts metadata correctly", () => {
  const details = formatEventDiscussionNotificationDetails({
    notification_type: "event_discussion_flagged",
    data: {
      event_title: "Healthcare Innovation Summit",
      sender_name: "Kavitha Raman",
      message: "Is there hands-on labs?",
    },
  });
  assert.deepEqual(details, {
    eventName: "Healthcare Innovation Summit",
    senderName: "Kavitha Raman",
    messageContent: "Is there hands-on labs?",
    isAnnouncement: false,
    isFlagged: true,
    isPendingReview: false,
  });
});

test("Commerce and payment gateway notifications route to Platform and Enterprise finance screens", () => {
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "payment_review_required", data: { payment_id: "p1" } }, "platform"),
    "/commerce/transactions",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "gateway_disconnected", data: {} }, "platform"),
    "/commerce/payment-settings",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "tax_rule_updated", data: {} }, "platform"),
    "/commerce/tax",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "payment_received", data: { payment_id: "p1" } }, "enterprise"),
    "/admin/finance/payments",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "settlement_completed", data: {} }, "enterprise"),
    "/admin/finance/settlements",
  );
  assert.equal(
    resolveNotificationTarget({ notification_type: "automatic", category: "refund_requested", data: {} }, "enterprise"),
    "/admin/finance/refunds",
  );
});
