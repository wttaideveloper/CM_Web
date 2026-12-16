/** Centralized label map for raw backend enums. */
export const LABELS: Record<string, string> = {
  cart_order: "Product Order",
  service_order: "Service Booking",
  event_order: "Event Ticket",
  training_order: "Training Enrollment",
  custom: "Custom",
  needs_reconciliation: "Needs Reconciliation",
  frankfurter: "Frankfurter API",
  test: "Test",
  razorpay: "Razorpay",
  stripe: "Stripe",
  cart: "Cart Order",
};

export function labelFor(raw: string | null | undefined): string {
  if (!raw) return "—";
  const key = raw.trim().toLowerCase();
  return LABELS[key] ?? raw.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default LABELS;