import { describe, expect, it } from "vitest";
import { workflowNotificationTarget } from "./PlatformWorkflowNotifications";
import type { WorkflowNotification } from "@ihp/realtime";

function notification(
  category: string,
  entityType: string,
): WorkflowNotification {
  return {
    id: "notification-1",
    notification_id: "notification-1",
    user_id: "user-1",
    is_read: false,
    read_at: null,
    delivered_at: null,
    title: "New provider application",
    message: "A provider application is waiting for review.",
    notification_type: "automatic",
    category,
    metadata: {
      entity_type: entityType,
      application_id: "application-1",
    },
    created_at: "2026-12-17T00:00:00Z",
  };
}

describe("workflowNotificationTarget", () => {
  it("routes queued provider applications to their review detail", () => {
    expect(
      workflowNotificationTarget(
        notification("provider_application_queued", "provider_application"),
      ),
    ).toBe("/physician-applications/application-1");
  });

  it("does not treat unrelated queued notifications as provider applications", () => {
    expect(
      workflowNotificationTarget(
        notification("provider_application_queued", "event"),
      ),
    ).toBeNull();
  });

  it("routes provider expiry reminders to the application review detail", () => {
    expect(
      workflowNotificationTarget(
        notification("provider_credential_expiring", "provider_application"),
      ),
    ).toBe("/physician-applications/application-1");
  });
});
