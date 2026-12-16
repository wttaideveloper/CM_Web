import { strict as assert } from "node:assert";
import { describe, it } from "vitest";

import {
  formatReviewModerationNotificationDetails,
  formatReviewModerationNotificationTitle,
  formatReviewNotificationDetails,
  formatReviewSubmissionNotification,
  resolveNotificationTarget,
} from "./event-notification-routing.ts";

describe("product order notification routing", () => {
  for (const notification_type of [
    "product_order_created",
    "product_order_cancellation_requested",
    "product_order_refund_requested",
  ]) {
    it(`routes ${notification_type} to the Enterprise order view`, () => {
      assert.equal(
        resolveNotificationTarget({ notification_type, data: { order_id: "order-42" } }, "enterprise"),
        "/admin/products/orders?order_id=order-42",
      );
    });

    it(`routes ${notification_type} to the Super Admin order view`, () => {
      assert.equal(
        resolveNotificationTarget({ notification_type, data: { order_id: "order-42" } }, "platform"),
        "/products/orders?order_id=order-42",
      );
    });
  }

  it("still opens the order screen when no order id is present", () => {
    assert.equal(
      resolveNotificationTarget({ notification_type: "product_order_created", data: {} }, "enterprise"),
      "/admin/products/orders",
    );
    assert.equal(
      resolveNotificationTarget({ notification_type: "product_order_created", data: {} }, "platform"),
      "/products/orders",
    );
  });

  it("reads camelCase and nested metadata order ids", () => {
    assert.equal(
      resolveNotificationTarget({ notification_type: "order_created", metadata: { orderId: "order-7" }, data: {} }, "enterprise"),
      "/admin/products/orders?order_id=order-7",
    );
    assert.equal(
      resolveNotificationTarget({ notification_type: "order_placed", data: { item_id: "order-8" } }, "platform"),
      "/products/orders?order_id=order-8",
    );
  });
});

describe("product review notification routing", () => {
  it("opens the Platform product review queue for submissions", () => {
    assert.equal(
      resolveNotificationTarget({
        notification_type: "product_review_submitted",
        data: { product_id: "product-1", review_id: "review-1" },
      }, "platform"),
      "/products?view=reviews&item_id=product-1&review_id=review-1",
    );
  });

  it("opens the Platform product review queue for moderation decisions", () => {
    assert.equal(
      resolveNotificationTarget({
        notification_type: "product_review_approved",
        data: { product_id: "product-2", review_id: "review-2", new_status: "approved" },
      }, "platform"),
      "/products?view=reviews&item_id=product-2&review_id=review-2&status=approved",
    );
  });

  it("flags deleted product reviews with the audit view", () => {
    assert.equal(
      resolveNotificationTarget({
        notification_type: "product_review_deleted",
        data: { product_id: "product-3", review_id: "review-3", status: "deleted" },
      }, "platform"),
      "/products?view=reviews&item_id=product-3&review_id=review-3&status=deleted&show_audit=true",
    );
  });

  it("opens the Enterprise product details review tab", () => {
    assert.equal(
      resolveNotificationTarget({
        notification_type: "product_review_submitted",
        data: { product_id: "product-4", review_id: "review-4" },
      }, "enterprise"),
      "/admin/products/product-4?tab=reviews&review_id=review-4",
    );
  });

  it("falls back to the Enterprise product list when no product id is present", () => {
    assert.equal(
      resolveNotificationTarget({
        notification_type: "product_review_moderated",
        data: { item_type: "product", review_id: "review-5" },
      }, "enterprise"),
      "/admin/products?tab=reviews&review_id=review-5",
    );
  });
});

describe("product review notification formatting", () => {
  it("formats moderation titles and details for products", () => {
    assert.equal(
      formatReviewModerationNotificationTitle({ notification_type: "product_review_moderated", data: { product_id: "p-1" } }),
      "Product review updated",
    );
    assert.equal(
      formatReviewModerationNotificationTitle({ notification_type: "product_review_deleted", data: { product_id: "p-1" } }),
      "Product review deleted",
    );
    assert.deepEqual(
      formatReviewModerationNotificationDetails({
        notification_type: "product_review_moderated",
        data: {
          product_id: "p-1",
          product_name: "Yoga Mat",
          actor_name: "Priya",
          actor_role: "super_admin",
          action: "approved",
        },
      }),
      { actorName: "Priya", actorRole: "Super Admin", action: "approved", itemName: "Yoga Mat", itemType: "Product" },
    );
  });

  it("formats submission details for products", () => {
    assert.deepEqual(
      formatReviewNotificationDetails({
        notification_type: "product_review_submitted",
        data: {
          product_id: "p-2",
          product_name: "Yoga Mat",
          reviewer_name: "Asha",
          rating: 4,
          review_comment: "Great",
        },
      }),
      { learnerName: "Asha", itemName: "Yoga Mat", itemType: "Product", rating: 4, reviewComment: "Great" },
    );
  });

  it("uses product-specific submission titles and copy", () => {
    assert.deepEqual(
      formatReviewSubmissionNotification({
        notification_type: "product_review_submitted",
        data: { product_id: "p-3", product_name: "Yoga Mat", reviewer_name: "Asha", rating: 4, review_comment: "Great", status: "approved" },
      }),
      { title: "Product review published", message: 'Asha posted a 4-star review on "Yoga Mat". Review: "Great"' },
    );
    assert.deepEqual(
      formatReviewSubmissionNotification({
        notification_type: "product_review_submitted",
        data: { product_id: "p-3", product_name: "Yoga Mat", reviewer_name: "Asha", status: "pending", resubmitted: true },
      }),
      { title: "Product review resubmitted", message: 'Asha resubmitted a review of "Yoga Mat".' },
    );
  });
});
