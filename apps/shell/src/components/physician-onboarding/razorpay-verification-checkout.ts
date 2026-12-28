import type { VerificationPaymentCreated } from "./provider-verification-payment";

export interface RazorpayCheckoutResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  prefill: { name: string; email: string };
  handler: (result: RazorpayCheckoutResult) => void;
  modal: { ondismiss: () => void };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", callback: (event: { error?: { description?: string } }) => void) => void;
}

/** Identifies a user dismissal separately from a failed payment attempt. */
export class RazorpayCheckoutCancelledError extends Error {
  constructor() {
    super("Razorpay checkout was cancelled.");
    this.name = "RazorpayCheckoutCancelledError";
  }
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const activeNonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
    if (activeNonce) script.nonce = activeNonce;
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () =>
      window.Razorpay
        ? resolve()
        : reject(new Error("Razorpay checkout did not initialize."));
    script.onerror = () => reject(new Error("Unable to load Razorpay checkout."));
    document.head.appendChild(script);
  });
}

export async function collectRazorpayVerification(
  payment: VerificationPaymentCreated,
  applicant: { name: string; email: string },
): Promise<RazorpayCheckoutResult> {
  const { checkout } = payment;
  const key = checkout.key_id;
  const orderId = checkout.order_id;
  const amount = Number(checkout.amount);
  const currency = checkout.currency;
  if (
    typeof key !== "string" ||
    typeof orderId !== "string" ||
    !Number.isFinite(amount) ||
    typeof currency !== "string"
  ) {
    throw new Error("Razorpay checkout details are incomplete.");
  }
  await loadRazorpay();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Razorpay checkout did not initialize.");

  return new Promise((resolve, reject) => {
    let settled = false;
    const instance = new Razorpay({
      key,
      order_id: orderId,
      amount,
      currency,
      name: "Invigorate Health",
      prefill: applicant,
      handler: (result) => {
        settled = true;
        resolve(result);
      },
      modal: {
        ondismiss: () => {
          if (!settled) reject(new RazorpayCheckoutCancelledError());
        },
      },
    });
    instance.on("payment.failed", (event) => {
      if (settled) return;
      settled = true;
      reject(new Error(event.error?.description || "Razorpay payment failed."));
    });
    instance.open();
  });
}
