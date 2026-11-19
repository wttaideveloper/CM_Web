"use client";

import { useRouter } from "next/navigation";
import { useEnterpriseWorkflowNotifications } from "@/realtime/enterprise-workflow-notifications";
import {
  formatNotificationTimestamp,
  formatBlogWorkflowNotification,
  formatEventFeedbackNotificationDetails,
  formatGroupChatNotificationDetails,
  getGroupChatNotificationTarget,
  formatReviewModerationNotificationTitle,
  formatReviewSubmissionNotification,
  formatServiceBookingNotificationDetails,
  formatTrainingNotificationDetails,
  handleNotificationClick,
  notificationReason,
} from "@ihp/realtime";

export default function WorkflowNotificationsPage() {
  const state = useEnterpriseWorkflowNotifications();
  const router = useRouter();
  const items = state.items;
  const unreadCount = items.filter((item) => !item.is_read).length;

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-[#06201c]">Notifications</h2>
        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={() => {
              void state.markAllRead().catch(() => undefined);
            }}
            className="rounded-xl border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] hover:bg-[#f4faf7]"
          >
            Mark all read
          </button>
        ) : null}
      </div>
      {state.readError || state.readAllError ? (
        <p role="alert" className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-4 py-3 text-sm text-[#8f3b2f]">
          Unable to update notification status. Please try again.
        </p>
      ) : null}
      {state.error ? (
        <p role="alert" className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] px-4 py-3 text-sm text-[#8f3b2f]">
          Unable to load Enterprise workflow notifications. Please refresh and try again.
        </p>
      ) : null}
      {items.length === 0 ? (
        state.isLoading ? (
          <p role="status" className="text-sm text-[#52736a]">Loading notifications...</p>
        ) : (
          <p className="text-sm text-[#52736a]">No notifications.</p>
        )
      ) : (
        <div className="divide-y divide-[#edf3f0] overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white">
          {items.map((item) => {
            const notificationTitle = formatReviewModerationNotificationTitle({
              notification_type: item.notification_type,
              category: item.category,
              metadata: item.metadata,
              data: item.metadata,
              title: item.title,
              body: item.message,
            }) ?? item.title;
            const reviewSubmission = formatReviewSubmissionNotification({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata, title: item.title, body: item.message });
            const blogWorkflow = formatBlogWorkflowNotification({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata, title: item.title, body: item.message });
            const feedbackDetails = formatEventFeedbackNotificationDetails({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata, title: item.title, body: item.message });
            const groupMessage = formatGroupChatNotificationDetails({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata, title: item.title, body: item.message });
            const serviceBooking = formatServiceBookingNotificationDetails({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata, title: item.title, body: item.message });
            const displayTitle = serviceBooking?.title ?? notificationTitle;
            const displayMessage = serviceBooking?.message ?? item.message;
            const reason = serviceBooking ? null : notificationReason({ data: item.metadata, body: item.message });
            const { trainingTitle, senderName, learnerName, enrollmentStatus } = formatTrainingNotificationDetails({
              notification_type: item.notification_type,
              title: item.title,
              body: item.message,
              data: item.metadata,
            });
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  const input = {
                      id: item.id,
                      notification_type: item.notification_type,
                      category: item.category,
                      metadata: item.metadata,
                      data: item.metadata,
                      title: item.title,
                      body: item.message,
                    };
                  handleNotificationClick(
                    input,
                    "enterprise",
                    (id) => Promise.resolve(state.markRead(id)).then(() => undefined),
                    (target) => router.push(target),
                    getGroupChatNotificationTarget(input, "/admin/messages"),
                  );
                }}
                className={`block w-full p-3 text-left transition hover:bg-[#f4faf7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1f6a58] ${
                  item.is_read ? "bg-white" : "bg-[#f1f8f4]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-semibold text-[#06201c]">{groupMessage?.title ?? (feedbackDetails ? "New Event attendee feedback" : blogWorkflow?.title ?? reviewSubmission?.title ?? displayTitle)}</p>
                  {item.created_at ? (
                    <span className="text-xs font-semibold text-[#7f9d94]">
                      {formatNotificationTimestamp(item.created_at)}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-[#52736a]">{groupMessage?.message ?? blogWorkflow?.message ?? reviewSubmission?.message ?? displayMessage}</p>
                {groupMessage ? <p className="mt-1 text-xs font-semibold text-[#1f6a58]">{groupMessage.contextLabel}{groupMessage.groupName ? ` \u00b7 ${groupMessage.groupName}` : ""}</p> : null}
                {serviceBooking?.serviceName ? <p className="mt-1 text-xs font-semibold text-[#1f6a58]">Service: {serviceBooking.serviceName}</p> : null}
                {serviceBooking?.status ? <p className="mt-1 text-xs font-semibold text-[#52736a]">Booking status: {serviceBooking.status}</p> : null}
                {serviceBooking?.appointment ? <p className="mt-1 text-xs font-semibold text-[#52736a]">Appointment: {serviceBooking.appointment}</p> : null}
                {serviceBooking?.deliveryMode ? <p className="mt-1 text-xs font-semibold text-[#52736a]">Delivery: {serviceBooking.deliveryMode}</p> : null}
                {feedbackDetails?.attendeeName ? <p className="mt-1 text-xs font-semibold text-[#52736a]">Attendee: {feedbackDetails.attendeeName}</p> : null}
                {feedbackDetails?.eventTitle ? <p className="mt-1 text-xs font-semibold text-[#1f6a58]">Event: {feedbackDetails.eventTitle}</p> : null}
                {feedbackDetails?.comment ? <p className="mt-2 whitespace-pre-wrap rounded-lg bg-[#f4faf7] p-3 text-sm text-[#31594d]">{feedbackDetails.comment}</p> : null}
                {!groupMessage && senderName ? <p className="mt-1 text-xs font-semibold text-[#52736a]">From: {senderName}</p> : null}
                {!groupMessage && learnerName ? <p className="mt-1 text-xs font-semibold text-[#52736a]">Learner: {learnerName}</p> : null}
                {!groupMessage && trainingTitle ? (
                  <p className="mt-1 text-xs font-semibold text-[#1f6a58]">Training: {trainingTitle}</p>
                ) : null}
                {!groupMessage && enrollmentStatus ? <p className="mt-1 text-xs font-semibold text-[#52736a]">Enrollment status: {enrollmentStatus.replace(/[_-]+/g, " ")}</p> : null}
                {reason ? <p className="mt-1 text-xs text-[#8a5a00]">Reason: {reason}</p> : null}
              </button>
            );
          })}
        </div>
      )}
    </main>
  );
}
