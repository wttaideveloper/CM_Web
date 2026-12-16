/** Supported payment gateway identifiers for Platform settings previews. */
export type PaymentGatewayId = "test" | "razorpay" | "stripe" | "paypal" | "plaid";

export type PaymentGatewayPreview = {
  id: PaymentGatewayId;
  name: string;
  availability: "preview-only" | "unsupported";
  summary: string;
  environment: "Unknown";
};

/** Static, API-safe gateway presentation metadata for the Phase 2 settings preview. */
export const paymentGatewayPreviews: readonly PaymentGatewayPreview[] = [
  {
    id: "test",
    name: "Test (sandbox)",
    availability: "preview-only",
    summary: "Sandbox gateway used for integration testing. Configuration will be available when the documented management API is provided.",
    environment: "Unknown",
  },
  {
    id: "razorpay",
    name: "Razorpay",
    availability: "preview-only",
    summary: "Gateway configuration will be available when the documented management API is provided.",
    environment: "Unknown",
  },
  {
    id: "stripe",
    name: "Stripe",
    availability: "preview-only",
    summary: "Gateway configuration will be available when the documented management API is provided.",
    environment: "Unknown",
  },
  {
    id: "paypal",
    name: "PayPal",
    availability: "preview-only",
    summary: "Gateway configuration will be available when the documented management API is provided.",
    environment: "Unknown",
  },
  {
    id: "plaid",
    name: "Plaid",
    availability: "preview-only",
    summary: "Gateway configuration will be available when the documented management API is provided.",
    environment: "Unknown",
  },
];

/** Finds static preview metadata for a supported payment gateway. */
export function getPaymentGatewayPreview(id: PaymentGatewayId) {
  return paymentGatewayPreviews.find((gateway) => gateway.id === id) ?? null;
}
